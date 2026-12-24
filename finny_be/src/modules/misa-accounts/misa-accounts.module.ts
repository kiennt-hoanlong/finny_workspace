import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AccountsModule } from '../accounts/accounts.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { MisaAccountLookupService } from './misa-account-lookup.service';
import { MisaAccountReadsService } from './misa-account-reads.service';
import { MisaAccountWritesService } from './misa-account-writes.service';
import { MisaAccountsController } from './misa-accounts.controller';

/**
 * "Bảng tra tài khoản MISA cũ" (FIN-02 UC 4.6). FIN-13 UC 4.17 imports it for
 * `MisaAccountLookupService`; nothing calls that yet.
 */
@Module({
  imports: [AuthModule, UsersModule, AuditLogModule, AccessControlModule, AccountsModule],
  controllers: [MisaAccountsController],
  providers: [MisaAccountReadsService, MisaAccountWritesService, MisaAccountLookupService],
  exports: [MisaAccountLookupService],
})
export class MisaAccountsModule {}
