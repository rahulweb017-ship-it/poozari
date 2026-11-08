import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  registerDeviceSchema,
  unregisterDeviceSchema,
  type RegisterDeviceInput,
  type UnregisterDeviceInput,
} from '@poozari/shared';
import { CurrentUser, JwtPayload } from '../common/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

@Controller('devices')
export class PushController {
  constructor(private readonly prisma: PrismaService) {}

  /** Upserts by token, so a phone follows whoever signed in on it last. */
  @Post()
  @HttpCode(204)
  async register(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(registerDeviceSchema)) body: RegisterDeviceInput,
  ) {
    const data = { userId: user.sub, platform: body.platform, lang: body.lang };
    await this.prisma.deviceToken.upsert({
      where: { token: body.token },
      update: data,
      create: { token: body.token, ...data },
    });
  }

  /** Only removes the caller's own token, so nobody can silence someone else's phone. */
  @Post('unregister')
  @HttpCode(204)
  async unregister(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(unregisterDeviceSchema)) body: UnregisterDeviceInput,
  ) {
    await this.prisma.deviceToken.deleteMany({ where: { token: body.token, userId: user.sub } });
  }
}
