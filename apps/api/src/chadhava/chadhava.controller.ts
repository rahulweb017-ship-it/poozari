import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { createChadhavaOrderSchema, UserRole } from '@poozari/shared';
import { CurrentUser, type JwtPayload, Public, Roles } from '../common/decorators';
import { RolesGuard } from '../common/roles.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ChadhavaService } from './chadhava.service';

/**
 * Public listing and detail of chadhava events, and the customer's orders.
 * `:slug` is declared last so it never shadows the `orders` routes.
 */
@Controller('chadhava')
export class ChadhavaController {
  constructor(private readonly chadhava: ChadhavaService) {}

  @Public()
  @Get()
  list() {
    return this.chadhava.listPublic();
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.CUSTOMER)
  @Get('orders/me')
  listMine(@CurrentUser() user: JwtPayload) {
    return this.chadhava.listForCustomer(user.sub);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.CUSTOMER)
  @Get('orders/:id')
  getOrder(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.chadhava.getForCustomer(user.sub, id);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.CUSTOMER)
  @Post('orders')
  createOrder(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(createChadhavaOrderSchema)) body: any,
  ) {
    return this.chadhava.createOrder(user.sub, body);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.CUSTOMER)
  @Post('orders/:id/payment-order')
  createPaymentOrder(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.chadhava.createPaymentOrder(user.sub, id);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.CUSTOMER)
  @Post('orders/:id/verify-payment')
  verifyPayment(@CurrentUser() user: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.chadhava.verifyPayment(user.sub, id, body);
  }

  @Public()
  @Get(':slug')
  getOne(@Param('slug') slug: string) {
    return this.chadhava.getPublic(slug);
  }
}
