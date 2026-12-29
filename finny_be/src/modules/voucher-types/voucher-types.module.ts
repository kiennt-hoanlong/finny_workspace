import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { NumberingRulesModule } from '../numbering-rules/numbering-rules.module';
import { VoucherAttachmentRulesService } from './voucher-attachment-rules.service';
import { VoucherTypeReadsService } from './voucher-type-reads.service';
import { VoucherTypeVersionsService } from './voucher-type-versions.service';
import { VoucherTypeWritesService } from './voucher-type-writes.service';
import { VoucherTypesController } from './voucher-types.controller';

/** "Loại chứng từ" and their attachment rules (FIN-02 UC 4.10). */
@Module({
  imports: [
    AuthModule,
    AuditLogModule,
    AccessControlModule,
    NotificationsModule,
    NumberingRulesModule,
  ],
  controllers: [VoucherTypesController],
  providers: [
    VoucherTypeReadsService,
    VoucherTypeVersionsService,
    VoucherTypeWritesService,
    VoucherAttachmentRulesService,
  ],
  exports: [VoucherTypeReadsService],
})
export class VoucherTypesModule {}
