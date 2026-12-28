import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { ApprovalsModule } from '../approvals/approvals.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ControlSettingApprovalsService } from './control-setting-approvals.service';
import { ControlSettingValuesModule } from './control-setting-values.module';
import { ControlSettingVersionsService } from './control-setting-versions.service';
import { ControlSettingsController } from './control-settings.controller';
import { ControlSettingsService } from './control-settings.service';

/** "Tham số kiểm soát" and "Lựa chọn của Tổng giám đốc" (FIN-02 UC 4.7). */
@Module({
  imports: [
    AuthModule,
    AuditLogModule,
    AccessControlModule,
    NotificationsModule,
    ApprovalsModule,
    ControlSettingValuesModule,
  ],
  controllers: [ControlSettingsController],
  providers: [
    ControlSettingsService,
    ControlSettingVersionsService,
    ControlSettingApprovalsService,
  ],
})
export class ControlSettingsModule {}
