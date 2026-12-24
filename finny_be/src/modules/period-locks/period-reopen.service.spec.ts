import {
  EApiErrorCode,
  ECompanyRole,
  EApprovalRequestKind,
  EApprovalTargetType,
  EAuditAction,
  ELockStatus,
  EPeriodLockAction,
  EPeriodReopenOutcome,
  EPermissionAction,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { ApprovalHandlerRegistry, IStoredApproval } from '../approvals/approval-handlers';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { PasswordConfirmationService } from '../auth/password-confirmation.service';
import { ControlSettingValuesService } from '../control-settings/control-setting-values.service';
import { DocumentSequenceLockService } from '../journal/document-sequence-lock.service';
import { LedgerCatalogService } from '../journal/ledger-catalog.service';
import { ILedgerWriteOutcome, LedgerWriteService } from '../journal/ledger-write.service';
import { PeriodFactsService } from './period-facts.service';
import { PeriodListService } from './period-list.service';
import { PeriodNoticesService } from './period-notices.service';
import { PeriodReopenApprovalHandler } from './period-reopen.approval-handler';
import { PeriodReopenService } from './period-reopen.service';

const day = (value: string): Date => new Date(`${value}T00:00:00Z`);

const periodRow = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'p-03',
  companyId: 'hl',
  fiscalYearId: 'y-2026',
  number: 3,
  startDate: day('2026-03-01'),
  endDate: day('2026-03-31'),
  status: ELockStatus.Locked,
  isPreLocked: false,
  lockedAt: new Date(),
  ledgerHash: 'h'.repeat(64),
  lockedBy: { name: 'KTT' },
  fiscalYear: { year: 2026, fsIssuedOn: null, status: ELockStatus.Locked },
  ...overrides,
});

const company = {
  id: 'hl',
  name: 'Hoàn Long',
  isActive: true,
  firstPeriod: '2025-07',
  chiefAccountantId: 'ktt',
};
const user = { id: 'ktt', activeCompanyId: 'hl' } as IAuthUser;
const context = {} as IAuditContext;

describe('PeriodReopenService and its approval handler', () => {
  const tx = {
    accountingPeriod: { updateMany: jest.fn() },
    periodLockEvent: { create: jest.fn() },
    fiscalYear: { updateMany: jest.fn() },
  };
  const client = tx as unknown as Prisma.TransactionClient;
  let outcome: ILedgerWriteOutcome<unknown> | undefined;
  const ledger = {
    run: jest.fn(
      async (
        _companyId: string,
        _options: unknown,
        work: (c: Prisma.TransactionClient) => Promise<ILedgerWriteOutcome<unknown>>,
      ) => {
        outcome = await work(client);
        return outcome.result;
      },
    ),
  };
  const catalog = { lockPeriodsForChange: jest.fn() };
  const facts = {
    findOwn: jest.fn(),
    findCompany: jest.fn(),
    findNeighbour: jest.fn(),
    findLastLocked: jest.fn(),
  };
  const approvals = { findPending: jest.fn(), submit: jest.fn() };
  const notices = { recordReopened: jest.fn() };
  const list = { findOne: jest.fn() };
  const permissions = { findRolesAt: jest.fn(), composeHolderLabel: jest.fn() };
  const settings = { findValue: jest.fn() };
  const auditLog = { record: jest.fn() };
  const sequences = { reopen: jest.fn() };
  const passwords = { confirm: jest.fn() };
  const service = new PeriodReopenService(
    ledger as unknown as LedgerWriteService,
    catalog as unknown as LedgerCatalogService,
    facts as unknown as PeriodFactsService,
    approvals as unknown as ApprovalsService,
    notices as unknown as PeriodNoticesService,
    list as unknown as PeriodListService,
    permissions as unknown as PermissionsService,
    settings as unknown as ControlSettingValuesService,
    sequences as unknown as DocumentSequenceLockService,
    passwords as unknown as PasswordConfirmationService,
    {} as PrismaService,
  );
  const registry = new ApprovalHandlerRegistry();
  new PeriodReopenApprovalHandler(
    registry,
    service,
    permissions as unknown as PermissionsService,
    auditLog as unknown as AuditLogService,
  ).onModuleInit();
  const handler = registry.get(EApprovalRequestKind.PeriodReopen);

  const codeOf = async (promise: Promise<unknown>): Promise<EApiErrorCode | undefined> => {
    const error: unknown = await promise.catch((caught: unknown) => caught);
    return error instanceof AppException ? error.code : undefined;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    outcome = undefined;
    facts.findOwn.mockResolvedValue(periodRow());
    facts.findNeighbour.mockResolvedValue(null);
    facts.findCompany.mockResolvedValue(company);
    facts.findLastLocked.mockResolvedValue('2026-03');
    approvals.findPending.mockResolvedValue([]);
    approvals.submit.mockResolvedValue(['n-req']);
    permissions.findRolesAt.mockResolvedValue([ECompanyRole.ChiefAccountant]);
    permissions.composeHolderLabel.mockResolvedValue('Trần B (Tổng giám đốc)');
    tx.accountingPeriod.updateMany.mockResolvedValue({ count: 1 });
    tx.fiscalYear.updateMany.mockResolvedValue({ count: 1 });
    settings.findValue.mockResolvedValue(20);
    notices.recordReopened.mockResolvedValue(['n-3']);
    list.findOne.mockResolvedValue({ id: 'p-03' });
    sequences.reopen.mockResolvedValue({
      sequences: [],
      auditEntries: [{ action: EAuditAction.Update, objectType: 'DOCUMENT_NUMBER_SEQUENCE' }],
    });
  });

  it('H11, H15, E29: reopens at once, clears the lock and its hash, opens the year', async () => {
    const result = await service.reopen(
      user,
      'p-03',
      { reason: ' Sửa BT-2026-00012 ' },
      context,
      'Passw0rd!',
    );

    expect(result.outcome).toBe(EPeriodReopenOutcome.Reopened);
    expect(tx.accountingPeriod.updateMany).toHaveBeenCalledWith({
      where: { id: 'p-03', status: ELockStatus.Locked },
      data: { status: ELockStatus.Open, lockedById: null, lockedAt: null, ledgerHash: null },
    });
    expect(tx.periodLockEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        periodId: 'p-03',
        action: EPeriodLockAction.Reopen,
        actorId: 'ktt',
        ledgerHash: 'h'.repeat(64),
        reason: 'Sửa BT-2026-00012',
      }) as unknown,
    });
    expect(tx.fiscalYear.updateMany).toHaveBeenCalledWith({
      where: { id: 'y-2026', status: ELockStatus.Locked },
      data: { status: ELockStatus.Open },
    });
    expect(sequences.reopen).toHaveBeenCalledWith(tx, { companyId: 'hl', periodId: 'p-03' });
    expect(outcome?.auditEntries.map(({ objectType }) => objectType)).toEqual([
      'ACCOUNTING_PERIOD',
      'FISCAL_YEAR',
      'DOCUMENT_NUMBER_SEQUENCE',
    ]);
    expect(notices.recordReopened).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ openerId: 'ktt', period: '2026-03', confirmedBy: null }),
    );
  });

  it('E11, QT-86 d: the deadline to lock again follows "Hạn khóa kỳ"', async () => {
    jest.useFakeTimers({ now: new Date('2027-05-10T03:00:00Z'), doNotFake: ['nextTick'] });
    try {
      await service.reopen(user, 'p-03', { reason: 'Sửa' }, context);
    } finally {
      jest.useRealTimers();
    }

    expect(notices.recordReopened).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ relockDeadline: '2027-05-20' }),
    );
  });

  it('mục 2.3 dòng 13, QT-03b: reopening at once asks the password first, outside the transaction', async () => {
    passwords.confirm.mockRejectedValueOnce(new Error('PASSWORD_CONFIRMATION_WRONG'));

    await expect(service.reopen(user, 'p-03', { reason: 'Sửa' }, context, 'wrong')).rejects.toThrow(
      'PASSWORD_CONFIRMATION_WRONG',
    );
    expect(passwords.confirm).toHaveBeenCalledWith(user, 'wrong', context);
    expect(ledger.run).not.toHaveBeenCalled();
  });

  it('a rule of the flow chart refuses before the password is asked', async () => {
    facts.findLastLocked.mockResolvedValue('2026-04');

    expect(await codeOf(service.reopen(user, 'p-03', { reason: 'Sửa' }, context, 'pw'))).toBe(
      EApiErrorCode.PeriodNotLastLocked,
    );
    expect(passwords.confirm).not.toHaveBeenCalled();
  });

  it('R18, R19: a blank reason does not reopen', async () => {
    expect(await codeOf(service.reopen(user, 'p-03', { reason: '   ' }, context))).toBe(
      EApiErrorCode.PeriodReopenReasonRequired,
    );
    expect(tx.accountingPeriod.updateMany).not.toHaveBeenCalled();
  });

  it('R16, R14: the rules of the flow chart refuse before anything is written', async () => {
    facts.findLastLocked.mockResolvedValue('2026-04');
    expect(await codeOf(service.reopen(user, 'p-03', { reason: 'Sửa' }, context))).toBe(
      EApiErrorCode.PeriodNotLastLocked,
    );
    facts.findLastLocked.mockResolvedValue('2026-03');
    approvals.findPending.mockResolvedValue([{ id: 'r-1' }]);
    expect(await codeOf(service.reopen(user, 'p-03', { reason: 'Sửa' }, context))).toBe(
      EApiErrorCode.PeriodReopenPending,
    );
    expect(tx.accountingPeriod.updateMany).not.toHaveBeenCalled();
  });

  it('H19: an issued year and a caller who is not CEO send a request; the period stays locked', async () => {
    facts.findOwn.mockResolvedValue(
      periodRow({
        fiscalYear: { year: 2026, fsIssuedOn: day('2027-03-30'), status: ELockStatus.Locked },
      }),
    );

    const result = await service.reopen(
      user,
      'p-03',
      { reason: 'Nộp lại báo cáo', evidenceFileIds: ['f-1'] },
      context,
    );

    expect(result.outcome).toBe(EPeriodReopenOutcome.Requested);
    expect(approvals.submit).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        kind: EApprovalRequestKind.PeriodReopen,
        companyId: 'hl',
        targetType: EApprovalTargetType.AccountingPeriod,
        targetKey: 'p-03',
        targetLabel: '03/2026',
        data: { periodId: 'p-03', reason: 'Nộp lại báo cáo' },
        reason: 'Nộp lại báo cáo',
        evidenceFileIds: ['f-1'],
        requesterId: 'ktt',
      }),
      context,
    );
    expect(tx.accountingPeriod.updateMany).not.toHaveBeenCalled();
    expect(outcome?.noticeIds).toEqual(['n-req']);
    // 4a: a request to the CEO asks no password; the CEO is asked on confirming.
    expect(passwords.confirm).not.toHaveBeenCalled();
  });

  it('H23: the CEO reopens an issued year at once', async () => {
    permissions.findRolesAt.mockResolvedValue([ECompanyRole.Ceo]);
    facts.findOwn.mockResolvedValue(
      periodRow({
        fiscalYear: { year: 2026, fsIssuedOn: day('2027-03-30'), status: ELockStatus.Locked },
      }),
    );

    const result = await service.reopen(user, 'p-03', { reason: 'Sửa' }, context);

    expect(result.outcome).toBe(EPeriodReopenOutcome.Reopened);
    expect(approvals.submit).not.toHaveBeenCalled();
    expect(permissions.findRolesAt).toHaveBeenCalledWith(tx, 'ktt', 'hl');
  });

  describe('the handler of PERIOD_REOPEN (4a, QT-20.3)', () => {
    const request: IStoredApproval = {
      id: 'r-1',
      kind: EApprovalRequestKind.PeriodReopen,
      companyId: 'hl',
      targetType: EApprovalTargetType.AccountingPeriod,
      targetKey: 'p-03',
      data: { periodId: 'p-03', reason: 'Nộp lại báo cáo' },
      requesterId: 'kt',
      decidedById: 'tgd',
      decidedAt: null,
    };

    it('4b: the requester must still hold "Mở lại"', () => {
      expect(handler.requiredAction).toBe(EPermissionAction.Reopen);
    });

    it('QT-20.3 a: the period must still be the last one locked', async () => {
      await expect(handler.recheck(client, request)).resolves.toBeNull();
      facts.findLastLocked.mockResolvedValue('2026-04');

      const refusal = await handler.recheck(client, request);

      expect(refusal?.code).toBe(EApiErrorCode.PeriodNotLastLocked);
    });

    it('H20, E25: reopens with the requester and the reason of the request; dòng 27 names the CEO', async () => {
      await handler.apply(client, request, context);

      expect(tx.periodLockEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ actorId: 'kt', reason: 'Nộp lại báo cáo' }) as unknown,
      });
      expect(notices.recordReopened).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          openerId: 'kt',
          confirmedBy: { id: 'tgd', label: 'Trần B (Tổng giám đốc)' },
        }) as unknown,
      );
      expect(auditLog.record).toHaveBeenCalledWith(
        tx,
        context,
        expect.arrayContaining([expect.objectContaining({ action: EAuditAction.Reopen })]),
      );
    });
  });
});
