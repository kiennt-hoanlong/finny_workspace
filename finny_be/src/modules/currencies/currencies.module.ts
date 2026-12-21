import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { CurrenciesController } from './currencies.controller';
import { CurrenciesService } from './currencies.service';

/** "Loại tiền" (FIN-02 UC 4.13). */
@Module({
  imports: [AuthModule, AuditLogModule, AccessControlModule],
  controllers: [CurrenciesController],
  providers: [CurrenciesService],
  exports: [CurrenciesService],
})
export class CurrenciesModule {}
