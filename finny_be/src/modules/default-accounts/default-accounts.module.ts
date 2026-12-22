import { forwardRef, Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AccountsModule } from '../accounts/accounts.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { VoucherTypesModule } from '../voucher-types/voucher-types.module';
import { DefaultAccountReadsService } from './default-account-reads.service';
import { DefaultAccountWritesService } from './default-account-writes.service';
import { DefaultAccountsController } from './default-accounts.controller';

/**
 * "Tài khoản ngầm định" (FIN-02 UC 4.12). The chart of accounts reads the rows on an account (UC 4.2
 * nhánh 1c) and the rows read accounts: the two modules refer to each other.
 */
@Module({
  imports: [
    AuthModule,
    AuditLogModule,
    AccessControlModule,
    forwardRef(() => AccountsModule),
    VoucherTypesModule,
  ],
  controllers: [DefaultAccountsController],
  providers: [DefaultAccountReadsService, DefaultAccountWritesService],
  exports: [DefaultAccountReadsService],
})
export class DefaultAccountsModule {}
