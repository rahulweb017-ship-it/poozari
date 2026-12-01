import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  kundliChartRequestSchema,
  kundliProfileSchema,
  kundliRequestSchema,
  matchRequestSchema,
  panchangMonthQuerySchema,
  panchangQuerySchema,
  placeSearchQuerySchema,
  rashifalQuerySchema,
  rashiSlugSchema,
  updateKundliProfileSchema,
  UserRole,
  type KundliChartRequest,
  type KundliProfileInput,
  type KundliRequest,
  type MatchRequest,
  type PanchangMonthQuery,
  type PanchangQuery,
  type PlaceSearchQuery,
  type RashifalQuery,
  type UpdateKundliProfileInput,
} from '@poozari/shared';
import { CurrentUser, type JwtPayload, Public, Roles } from '../common/decorators';
import { RolesGuard } from '../common/roles.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AstrologyService } from './astrology.service';
import { KundliProfilesService } from './kundli-profiles.service';
import { PlacesService } from './places.service';
import { AstrologyRateLimitGuard, RateLimit } from './rate-limit.guard';

/**
 * Free astrology tools. Public, but rate limited per client because a cache
 * miss costs a paid provider call. Birth details travel in POST bodies so
 * they stay out of URLs and access logs.
 */
@Public()
@UseGuards(AstrologyRateLimitGuard)
@Controller('astrology')
export class AstrologyController {
  constructor(
    private readonly astrology: AstrologyService,
    private readonly places: PlacesService,
  ) {}

  /** Place picker search; answered from our database, never the provider. */
  @RateLimit('search')
  @Get('places')
  searchPlaces(@Query(new ZodValidationPipe(placeSearchQuerySchema)) query: PlaceSearchQuery) {
    return this.places.search(query);
  }

  @RateLimit('lookup')
  @Get('panchang')
  panchang(@Query(new ZodValidationPipe(panchangQuerySchema)) query: PanchangQuery) {
    return this.astrology.panchang(query);
  }

  @RateLimit('lookup')
  @Get('panchang/month')
  panchangMonth(@Query(new ZodValidationPipe(panchangMonthQuerySchema)) query: PanchangMonthQuery) {
    return this.astrology.panchangMonth(query);
  }

  @RateLimit('compute')
  @HttpCode(200)
  @Post('kundli')
  kundli(@Body(new ZodValidationPipe(kundliRequestSchema)) body: KundliRequest) {
    return this.astrology.kundli(body.birth, body.lang);
  }

  @RateLimit('compute')
  @HttpCode(200)
  @Post('kundli/chart')
  chart(@Body(new ZodValidationPipe(kundliChartRequestSchema)) body: KundliChartRequest) {
    return this.astrology.chart(body.birth, body.chartType, body.style, body.lang);
  }

  @RateLimit('compute')
  @HttpCode(200)
  @Post('match')
  match(@Body(new ZodValidationPipe(matchRequestSchema)) body: MatchRequest) {
    return this.astrology.match(body.girl, body.boy, body.lang);
  }

  @RateLimit('lookup')
  @Get('rashifal')
  rashifal(@Query(new ZodValidationPipe(rashifalQuerySchema)) query: RashifalQuery) {
    return this.astrology.rashifal(query.date, query.lang);
  }

  @RateLimit('lookup')
  @Get('rashifal/:sign')
  async rashifalSign(
    @Param('sign', new ZodValidationPipe(rashiSlugSchema)) sign: string,
    @Query(new ZodValidationPipe(rashifalQuerySchema)) query: RashifalQuery,
  ) {
    const day = await this.astrology.rashifal(query.date, query.lang);
    return { ...day, signs: day.signs.filter((s) => s.sign === sign) };
  }
}

/** A customer's saved birth profiles. */
@UseGuards(RolesGuard)
@Roles(UserRole.CUSTOMER)
@Controller('astrology/profiles')
export class KundliProfilesController {
  constructor(private readonly profiles: KundliProfilesService) {}

  @Get()
  list(@CurrentUser() user: JwtPayload) {
    return this.profiles.list(user.sub);
  }

  @Post()
  create(@CurrentUser() user: JwtPayload, @Body(new ZodValidationPipe(kundliProfileSchema)) body: KundliProfileInput) {
    return this.profiles.create(user.sub, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateKundliProfileSchema)) body: UpdateKundliProfileInput,
  ) {
    return this.profiles.update(user.sub, id, body);
  }

  @Delete(':id')
  remove(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.profiles.remove(user.sub, id);
  }
}
