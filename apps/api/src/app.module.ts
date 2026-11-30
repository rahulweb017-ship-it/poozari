import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AddonsModule } from './addons/addons.module';
import { AdminModule } from './admin/admin.module';
import { AstrologyModule } from './astrology/astrology.module';
import { AuthModule } from './auth/auth.module';
import { ChadhavaModule } from './chadhava/chadhava.module';
import { BookingsModule } from './bookings/bookings.module';
import { CatalogModule } from './catalog/catalog.module';
import { ContentModule } from './content/content.module';
import { CurrencyModule } from './currency/currency.module';
import { EarningsModule } from './earnings/earnings.module';
import { EmailModule } from './email/email.module';
import { PushModule } from './push/push.module';
import { HomeSlidesModule } from './home-slides/home-slides.module';
import { JwtAuthGuard } from './common/jwt-auth.guard';
import { LiveModule } from './live/live.module';
import { PanditPortalModule } from './pandit-portal/pandit-portal.module';
import { PaymentsModule } from './payments/payments.module';
import { PrismaModule } from './prisma/prisma.module';
import { RazorpayWebhookModule } from './payments/webhook/razorpay-webhook.module';
import { ProductOrdersModule } from './product-orders/product-orders.module';
import { StorageModule } from './storage/storage.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    StorageModule,
    EmailModule,
    PushModule,
    AuthModule,
    CatalogModule,
    CurrencyModule,
    AddonsModule,
    HomeSlidesModule,
    ContentModule,
    BookingsModule,
    PaymentsModule,
    ProductOrdersModule,
    ChadhavaModule,
    RazorpayWebhookModule,
    AdminModule,
    EarningsModule,
    PanditPortalModule,
    LiveModule,
    AstrologyModule,
  ],
  providers: [
    // JWT auth runs globally; routes opt out with @Public().
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
