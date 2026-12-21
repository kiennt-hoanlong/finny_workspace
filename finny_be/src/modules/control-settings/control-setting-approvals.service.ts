import { EApprovalRequestKind, EControlSettingKey, EPermissionAction } from '@finny/shared';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { z } from 'zod';
import { ApprovalHandlerRegistry, IStoredApproval } from '../approvals/approval-handlers';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlSettingValuesService } from './control-setting-values.service';
import { composeSettingEntry, ControlSettingsService } from './control-settings.service';

const changeSchema = z.object({ key: z.enum(EControlSettingKey), value: z.number().int() });

const changeOf = (request: IStoredApproval) => ({
  companyId: request.companyId ?? '',
  ...changeSchema.parse(request.data),
});

/**
 * "Đổi tham số kiểm soát" waiting for the CEO (FIN-21 Bảng 4.9 dòng 3, QT-82 e). Confirmed, the
 * value is in force from then on; refused or withdrawn, the old one simply stays. The requester
 * is told by the approvals themselves; no second control notice (QT-84 g).
 */
@Injectable()
export class ControlSettingApprovalsService implements OnModuleInit {
  constructor(
    private readonly registry: ApprovalHandlerRegistry,
    private readonly values: ControlSettingValuesService,
    private readonly settings: ControlSettingsService,
    private readonly auditLog: AuditLogService,
  ) {}

  onModuleInit(): void {
    this.registry.register({
      kind: EApprovalRequestKind.ControlSettingChange,
      requiredAction: EPermissionAction.ChangePolicy,
      // The value was checked when sent and nobody changes the parameter while it waits.
      recheck: () => Promise.resolve(null),
      apply: async (tx, request, context) => {
        const { companyId, key, value } = changeOf(request);
        const before = await this.values.findValue(tx, companyId, key);
        await this.settings.save(
          tx,
          companyId,
          key,
          value,
          request.decidedById ?? request.requesterId,
        );
        await this.auditLog.record(
          tx,
          context,
          composeSettingEntry(companyId, key, before, value, null),
        );
        return [];
      },
      discard: () => Promise.resolve(),
      findFileIds: () => Promise.resolve([]),
      findTargetId: (_tx, request) => Promise.resolve(request.targetKey),
    });
  }
}
