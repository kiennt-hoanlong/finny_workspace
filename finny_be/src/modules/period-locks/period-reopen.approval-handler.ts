import { ECompanyRole, EApprovalRequestKind, EPermissionAction } from '@finny/shared';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { z } from 'zod';
import { PermissionsService } from '../access-control/permissions.service';
import { ApprovalHandlerRegistry, IStoredApproval } from '../approvals/approval-handlers';
import { AuditLogService } from '../audit-log/audit-log.service';
import { periodLockRefusal } from './period-lock.errors';
import { PeriodReopenService } from './period-reopen.service';

const dataSchema = z.object({ periodId: z.string(), reason: z.string() });

/**
 * "Mở lại kỳ" waiting for the CEO (FIN-02 UC 4.4 4a, FIN-21 Bảng 4.9). On confirmation QT-20.3 a
 * is checked again on the period held FOR UPDATE (still locked, still the last one locked; the
 * requester's cell is checked by the approvals), then the period reopens as the requester with the
 * reason of the request. Refused or withdrawn, nothing was ever changed. A lock of the next period
 * makes the request expire (QT-20.3 c), so it is never confirmed after that.
 */
@Injectable()
export class PeriodReopenApprovalHandler implements OnModuleInit {
  constructor(
    private readonly registry: ApprovalHandlerRegistry,
    private readonly reopening: PeriodReopenService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
  ) {}

  onModuleInit(): void {
    this.registry.register({
      kind: EApprovalRequestKind.PeriodReopen,
      requiredAction: EPermissionAction.Reopen,
      recheck: async (tx, request) => {
        const period = await this.reopening.holdPeriod(tx, companyOf(request), request.targetKey);
        const refusal = await this.reopening.findRefusal(tx, period, false);
        return refusal && periodLockRefusal.rule(refusal);
      },
      apply: async (tx, request, context) => {
        const { reason } = dataSchema.parse(request.data);
        const period = await this.reopening.holdPeriod(tx, companyOf(request), request.targetKey);
        const deciderId = request.decidedById ?? '';
        const written = await this.reopening.applyReopen(tx, period, {
          actorId: request.requesterId,
          reason,
          confirmedBy: {
            id: deciderId,
            label: await this.permissions.composeHolderLabel(tx, deciderId, ECompanyRole.Ceo),
          },
        });
        await this.auditLog.record(tx, context, written.auditEntries);
        return written.noticeIds;
      },
      discard: () => Promise.resolve(),
      findFileIds: () => Promise.resolve([]),
      findTargetId: (_tx, request) => Promise.resolve(request.targetKey),
    });
  }
}

const companyOf = (request: IStoredApproval): string => request.companyId ?? '';
