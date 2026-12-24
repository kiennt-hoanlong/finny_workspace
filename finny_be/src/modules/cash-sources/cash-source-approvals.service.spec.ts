import {
  EApprovalRequestKind,
  EApprovalTargetType,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
} from '@finny/shared';
import { CashSourceStatus, Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PermissionsService } from '../access-control/permissions.service';
import { ApprovalHandlerRegistry, IStoredApproval } from '../approvals/approval-handlers';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { CashSourceApprovalsService } from './cash-source-approvals.service';
import { CashSourceBalanceService } from './cash-source-balance.service';
import { CashSourceReadsService } from './cash-source-reads.service';
import { CashSourceWritesService } from './cash-source-writes.service';

const context = {} as IAuditContext;
const DECIDED_AT = new Date('2027-02-15T03:00:00Z');
const request: IStoredApproval = {
  id: 'r-stop',
  kind: EApprovalRequestKind.CashSourceDeactivate,
  companyId: 'hl',
  targetType: EApprovalTargetType.CashSource,
  targetKey: 's-1',
  data: {},
  requesterId: 'kt',
  decidedById: 'tgd',
  decidedAt: DECIDED_AT,
};
const expiredEntry = {
  action: EAuditAction.Update,
  module: EAuditModule.Fin21,
  objectType: EAuditObjectType.ApprovalRequest,
  objectId: 'r-change',
};

describe('CashSourceApprovalsService: a stop confirmed (4.16 Xác nhận 2d, QT-59 n)', () => {
  const tx = {
    cashSource: { update: jest.fn() },
    company: { findUniqueOrThrow: jest.fn().mockResolvedValue({ name: 'Hoàn Long' }) },
  };
  const client = tx as unknown as Prisma.TransactionClient;
  const registry = new ApprovalHandlerRegistry();
  const row = {
    id: 's-1',
    code: 'TM-HL',
    companyId: 'hl',
    status: CashSourceStatus.ACTIVE,
    custodianUserId: 'ktt',
  };
  const approvals = { expirePending: jest.fn() };
  const auditLog = { record: jest.fn() };
  const notifications = { record: jest.fn() };
  const service = new CashSourceApprovalsService(
    registry,
    { findRow: jest.fn().mockResolvedValue(row) } as unknown as CashSourceReadsService,
    {} as CashSourceWritesService,
    {} as CashSourceBalanceService,
    {} as PermissionsService,
    approvals as unknown as ApprovalsService,
    auditLog as unknown as AuditLogService,
    notifications as unknown as NotificationsService,
  );
  service.onModuleInit();
  const stop = () =>
    registry.get(EApprovalRequestKind.CashSourceDeactivate).apply(client, request, context);

  beforeEach(() => {
    auditLog.record.mockClear();
    notifications.record.mockReset().mockResolvedValue('n-28');
    approvals.expirePending.mockReset();
  });

  it('H107, H108: a waiting custodian change expires, logged with the stop, its requester told', async () => {
    approvals.expirePending.mockResolvedValue({
      requesterId: 'ktt',
      deciderIds: ['tgd'],
      auditEntry: expiredEntry,
    });

    await expect(stop()).resolves.toEqual(['n-28']);

    expect(approvals.expirePending).toHaveBeenCalledWith(client, {
      kind: EApprovalRequestKind.CashSourceCustodianChange,
      targetType: EApprovalTargetType.CashSource,
      targetKey: 's-1',
    });
    expect(tx.cashSource.update).toHaveBeenCalledWith({
      where: { id: 's-1' },
      data: { status: CashSourceStatus.INACTIVE },
    });
    expect(auditLog.record).toHaveBeenCalledTimes(1);
    expect(auditLog.record).toHaveBeenCalledWith(client, context, [
      expect.objectContaining({ objectId: 's-1' }),
      expiredEntry,
    ]);
    expect(notifications.record).toHaveBeenCalledTimes(1);
    expect(notifications.record).toHaveBeenCalledWith(client, {
      recipientUserId: 'ktt',
      kind: ENotificationKind.CashSourceCustodianChangeExpired,
      payload: { sourceCode: 'TM-HL', companyName: 'Hoàn Long', at: DECIDED_AT.toISOString() },
    });
  });

  it('H43: without one, only the stop is logged and nobody else is told', async () => {
    approvals.expirePending.mockResolvedValue(null);

    await expect(stop()).resolves.toEqual([]);

    expect(auditLog.record).toHaveBeenCalledWith(client, context, [
      expect.objectContaining({ objectId: 's-1' }),
    ]);
    expect(notifications.record).not.toHaveBeenCalled();
  });
});
