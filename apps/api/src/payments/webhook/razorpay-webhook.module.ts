import { Module } from '@nestjs/common';
import { ChadhavaModule } from '../../chadhava/chadhava.module';
import { LiveModule } from '../../live/live.module';
import { ProductOrdersModule } from '../../product-orders/product-orders.module';
import { PaymentsModule } from '../payments.module';
import { RazorpayWebhookController } from './razorpay-webhook.controller';
import { RazorpayWebhookService } from './razorpay-webhook.service';

/**
 * Deliberately a separate module rather than part of PaymentsModule.
 *
 * The webhook needs every payment flow, but ProductOrdersModule, LiveModule
 * and ChadhavaModule already import PaymentsModule for the gateway. Putting the
 * webhook inside PaymentsModule would close that loop into a circular
 * dependency; as a leaf that imports them all, nothing points back at it.
 */
@Module({
  imports: [PaymentsModule, ProductOrdersModule, LiveModule, ChadhavaModule],
  controllers: [RazorpayWebhookController],
  providers: [RazorpayWebhookService],
})
export class RazorpayWebhookModule {}
