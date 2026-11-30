import { Module } from '@nestjs/common';
import { PaymentsModule } from '../payments/payments.module';
import { ChadhavaAdminController } from './chadhava-admin.controller';
import { ChadhavaController } from './chadhava.controller';
import { ChadhavaService } from './chadhava.service';

@Module({
  imports: [PaymentsModule],
  controllers: [ChadhavaController, ChadhavaAdminController],
  providers: [ChadhavaService],
  exports: [ChadhavaService],
})
export class ChadhavaModule {}
