import {
  EApiErrorCode,
  EAuditAction,
  ELockStatus,
  EPeriodLockAction,
  EPeriodLockConditionCode,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { DocumentSequenceLockService } from '../journal/document-sequence-lock.service';
import { PeriodLockService as LedgerPeriodLockService } from '../journal/period-lock.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PeriodFactsService } from './period-facts.service';
import { PeriodListService } from './period-list.service';
import { PeriodLockService } from './period-lock.service';
import { PeriodNoticesService } from './period-notices.service';

const day = (value: string): Date => new Date(`${value}T00:00:00Z`);
const HASH = 'h'.repeat(64);

const periodRow = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'p-09',
  companyId: 'hl',
  fiscalYearId: 'y-2025',
  number: 9,
  startDate: day('2025-09-01'),
  endDate: day('2025-09-30'),
  status: ELockStatus.Open,
  isPreLocked: false,
  lockedAt: null,
  ledgerHash: null,
  lockedBy: null,
  fiscalYear: { year: 2025, fsIssuedOn: null, status: ELockStatus.Open },
  ...overrides,
});

const previousRow = periodRow({
  id: 'p-08',
  number: 8,
  startDate: day('2025-08-01'),
  status: ELockStatus.Locked,
});

const metFacts = {
  period: '2025-09',
  earliestOpenBefore: null,
  draftCount: 0,
  companyName: 'Hoàn Long',
  hasChiefAccountant: true,
  reconciliation: { runId: 'run-1', isFinished: true, discrepancyCount: 0 },
  openIncidents: [],
};

const company = {
  id: 'hl',
  name: 'Hoàn Long',
  isActive: true,
  firstPeriod: '2025-07',
  chiefAccountantId: 'ktt',
};
const user = { id: 'ktt', activeCompanyId: 'hl' } as IAuthUser;
const context = {} as IAuditContext;

describe('PeriodLockService (FIN-02 UC 4.4 luồng khóa, on FIN-13 PeriodLockService)', () => {
  const calls: string[] = [];
  const tx = {
    accountingPeriod: { updateMany: jest.fn(), update: jest.fn(), count: jest.fn() },
    periodLockEvent: { findFirst: jest.fn(), create: jest.fn() },
    fiscalYear: { updateMany: jest.fn() },
  };
  const client = tx as unknown as Prisma.TransactionClient;
  const prisma = {
    $transaction: jest.fn(
      (work: (c: Prisma.TransactionClient) => Promise<unknown>, options: unknown) => {
        calls.push(`transaction ${JSON.stringify(options)}`);
        return work(client);
      },
    ),
  };
  const ledgerLocks = {
    reconcile: jest.fn(() => {
      calls.push('reconcile');
      return Promise.resolve({ runId: 'run-1' });
    }),
    computeChecksum: jest.fn(),
    findChangedEntries: jest.fn(),
  };
  const sequences = { close: jest.fn() };
  const facts = {
    findOwn: jest.fn(),
    findCompany: jest.fn(),
    findNeighbour: jest.fn(),
    findConditionFacts: jest.fn(),
    findUnclassifiedCash: jest.fn(),
    findSeals: jest.fn(),
    findUnsettledAccounts: jest.fn(),
  };
  const approvals = { findPending: jest.fn(), expirePending: jest.fn() };
  const notices = { recordLocked: jest.fn(), recordReopenExpired: jest.fn() };
  const list = { findOne: jest.fn() };
  const auditLog = { record: jest.fn() };
  const notifications = { dispatchAll: jest.fn() };
  const service = new PeriodLockService(
    prisma as unknown as PrismaService,
    ledgerLocks as unknown as LedgerPeriodLockService,
    sequences as unknown as DocumentSequenceLockService,
    facts as unknown as PeriodFactsService,
    approvals as unknown as ApprovalsService,
    notices as unknown as PeriodNoticesService,
    list as unknown as PeriodListService,
    { findHeld: jest.fn().mockResolvedValue([]) } as unknown as PermissionsService,
    auditLog as unknown as AuditLogService,
    notifications as unknown as NotificationsService,
  );

  const codeOf = async (promise: Promise<unknown>): Promise<EApiErrorCode | undefined> => {
    const error: unknown = await promise.catch((caught: unknown) => caught);
    return error instanceof AppException ? error.code : undefined;
  };
  const auditActions = (): EAuditAction[] =>
    (auditLog.record.mock.calls as [unknown, unknown, { action: EAuditAction }[]][]).flatMap(
      ([, , entries]) => entries.map(({ action }) => action),
    );

  beforeEach(() => {
    jest.clearAllMocks();
    calls.length = 0;
    tx.accountingPeriod.updateMany.mockImplementation(() => {
      calls.push('updateMany');
      return Promise.resolve({ count: 1 });
    });
    tx.accountingPeriod.count.mockResolvedValue(3);
    tx.periodLockEvent.findFirst.mockResolvedValue(null);
    facts.findOwn.mockResolvedValue(periodRow());
    facts.findNeighbour.mockResolvedValue(previousRow);
    facts.findCompany.mockResolvedValue(company);
    facts.findConditionFacts.mockResolvedValue(metFacts);
    facts.findUnclassifiedCash.mockResolvedValue({ count: 2, total: 7_500_000 });
    ledgerLocks.computeChecksum.mockResolvedValue(HASH);
    ledgerLocks.findChangedEntries.mockResolvedValue([]);
    facts.findSeals.mockResolvedValue([]);
    sequences.close.mockResolvedValue({
      sequences: [],
      auditEntries: [{ action: EAuditAction.Update, objectType: 'DOCUMENT_NUMBER_SEQUENCE' }],
    });
    approvals.findPending.mockResolvedValue([]);
    notices.recordLocked.mockResolvedValue(['n-1']);
    list.findOne.mockResolvedValue({ id: 'p-09' });
  });

  it('H03, H09, H36, H37: reconciles first, then one READ COMMITTED transaction that locks first', async () => {
    await service.lock(user, 'p-09', { reason: 'Khóa sớm theo chỉ đạo' }, context);

    expect(calls.slice(0, 3)).toEqual([
      'reconcile',
      `transaction ${JSON.stringify({ isolationLevel: 'ReadCommitted', timeout: 30_000 })}`,
      'updateMany',
    ]);
    expect(tx.accountingPeriod.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 'p-09', companyId: 'hl', status: ELockStatus.Open },
      data: expect.objectContaining({ status: ELockStatus.Locked, lockedById: 'ktt' }) as unknown,
    });
    expect(facts.findConditionFacts).toHaveBeenCalledWith(tx, company, expect.anything(), 'run-1');
    expect(ledgerLocks.computeChecksum).toHaveBeenCalledWith(tx, 'hl', 'p-09');
    expect(tx.accountingPeriod.update).toHaveBeenCalledWith({
      where: { id: 'p-09' },
      data: { ledgerHash: HASH, lockedAt: expect.any(Date) as unknown },
    });
    expect(tx.periodLockEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: EPeriodLockAction.Lock,
        ledgerHash: HASH,
        unclassifiedCashCount: 2,
        unclassifiedCashTotal: 7_500_000,
        reason: 'Khóa sớm theo chỉ đạo',
      }) as unknown,
    });
    expect(sequences.close).toHaveBeenCalledWith(
      tx,
      { companyId: 'hl', periodId: 'p-09' },
      expect.any(Date),
    );
    expect(auditActions()).toEqual([EAuditAction.LockPeriod, EAuditAction.Update]);
    expect(notifications.dispatchAll).toHaveBeenCalledWith(['n-1']);
  });

  it('R08, QT-93 e: a period locked already, or from the start, runs no reconciliation', async () => {
    facts.findOwn.mockResolvedValue(periodRow({ status: ELockStatus.Locked }));

    expect(await codeOf(service.lock(user, 'p-09', {}, context))).toBe(
      EApiErrorCode.PeriodAlreadyLocked,
    );
    expect(ledgerLocks.reconcile).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('E03: a second lock that passed the first look finds the period locked under its update', async () => {
    tx.accountingPeriod.updateMany.mockResolvedValue({ count: 0 });
    facts.findOwn
      .mockResolvedValueOnce(periodRow())
      .mockResolvedValueOnce(periodRow({ status: ELockStatus.Locked }));

    expect(await codeOf(service.lock(user, 'p-09', {}, context))).toBe(
      EApiErrorCode.PeriodAlreadyLocked,
    );
    expect(facts.findConditionFacts).not.toHaveBeenCalled();
  });

  it('R06, R36, R38: an unmet condition throws with the six, so the transaction undoes the lock', async () => {
    facts.findConditionFacts.mockResolvedValue({
      ...metFacts,
      reconciliation: { runId: 'run-1', isFinished: true, discrepancyCount: 1 },
    });

    const error: unknown = await service.lock(user, 'p-09', {}, context).catch((e: unknown) => e);

    expect((error as AppException).code).toBe(EApiErrorCode.PeriodLockConditionsUnmet);
    expect((error as AppException).details?.[2]).toMatchObject({
      code: EPeriodLockConditionCode.BalancesReconciled,
      isMet: false,
    });
    expect(tx.periodLockEvent.create).not.toHaveBeenCalled();
    expect(sequences.close).not.toHaveBeenCalled();
  });

  it('4a, E23: a waiting reopen request of the previous period needs the confirmation the lock dialog sends', async () => {
    approvals.findPending.mockResolvedValue([{ id: 'r-1', targetKey: 'p-08' }]);

    expect(await codeOf(service.lock(user, 'p-09', {}, context))).toBe(
      EApiErrorCode.PeriodLockExpiresReopen,
    );
    expect(tx.periodLockEvent.create).not.toHaveBeenCalled();
  });

  it('H10: confirmed, the request expires; requester and decider are told', async () => {
    approvals.findPending.mockResolvedValue([{ id: 'r-1', targetKey: 'p-08' }]);
    approvals.expirePending.mockResolvedValue({
      requesterId: 'ktt',
      deciderIds: ['tgd'],
      auditEntry: { action: EAuditAction.Update },
    });
    notices.recordReopenExpired.mockResolvedValue(['n-18', 'n-23']);

    await service.lock(user, 'p-09', { isExpiryConfirmed: true }, context);

    expect(notices.recordReopenExpired).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ period: '2025-08', nextPeriod: '2025-09', deciderIds: ['tgd'] }),
    );
    expect(notifications.dispatchAll).toHaveBeenCalledWith(['n-1', 'n-18', 'n-23']);
  });

  it('H16, H17: a lock again names what FIN-13 found changed since the last lock', async () => {
    const lockedBefore = new Date('2026-04-01T00:00:00Z');
    tx.periodLockEvent.findFirst.mockResolvedValue({
      ledgerHash: 'a'.repeat(64),
      occurredAt: lockedBefore,
    });
    ledgerLocks.findChangedEntries.mockResolvedValue([
      { journalEntryId: 'e3', entryNumber: 'BT-2025-00003', change: 'CANCELLED' },
      { journalEntryId: 'e1', entryNumber: 'BT-2025-00001', change: 'AMENDED' },
      { journalEntryId: 'e9', entryNumber: 'BT-2025-00009', change: 'ADDED' },
    ]);

    await service.lock(user, 'p-09', {}, context);

    expect(ledgerLocks.findChangedEntries).toHaveBeenCalledWith(tx, 'hl', {
      periodId: 'p-09',
      from: lockedBefore,
      to: expect.any(Date) as unknown,
    });
    expect(notices.recordLocked).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        change: {
          previousLockedAt: lockedBefore.toISOString(),
          added: ['BT-2025-00009'],
          amended: ['BT-2025-00001'],
          cancelled: ['BT-2025-00003'],
        },
      }),
    );
  });

  it('E44: the moment of the lock is read once the period is held, so no entry falls between', async () => {
    let heldAt = Infinity;
    tx.accountingPeriod.updateMany.mockImplementationOnce(async () => {
      // An entry being saved holds the period; the lock waits for it.
      await new Promise((resolve) => {
        setTimeout(resolve, 20);
      });
      heldAt = Date.now();
      return { count: 1 };
    });
    tx.periodLockEvent.findFirst.mockResolvedValue({
      ledgerHash: 'a'.repeat(64),
      occurredAt: new Date('2026-04-01T00:00:00Z'),
    });

    await service.lock(user, 'p-09', {}, context);

    const [[, , { to }]] = ledgerLocks.findChangedEntries.mock.calls as [
      [unknown, unknown, { to: Date }],
    ];
    expect(to.getTime()).toBeGreaterThanOrEqual(heldAt);
    expect(tx.accountingPeriod.update).toHaveBeenCalledWith({
      where: { id: 'p-09' },
      data: { ledgerHash: HASH, lockedAt: to },
    });
    expect(tx.periodLockEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ occurredAt: to }) as unknown,
    });
  });

  it('H46: another hash on the same period before it is told, even with no entry to list', async () => {
    const lockedBefore = new Date('2026-04-01T00:00:00Z');
    tx.periodLockEvent.findFirst.mockResolvedValue({
      ledgerHash: 'a'.repeat(64),
      occurredAt: lockedBefore,
    });
    facts.findSeals.mockResolvedValue([
      { ledgerHash: 'p'.repeat(64), occurredAt: new Date('2026-03-01T00:00:00Z') },
    ]);

    await service.lock(user, 'p-09', {}, context);

    expect(facts.findSeals).toHaveBeenCalledWith(tx, 'p-08');
    expect(notices.recordLocked).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        change: {
          previousLockedAt: lockedBefore.toISOString(),
          added: [],
          amended: [],
          cancelled: [],
        },
      }),
    );
  });

  it('H42, issue #54: another hash only because the period before changed is dòng 1', async () => {
    tx.periodLockEvent.findFirst.mockResolvedValue({
      ledgerHash: 'a'.repeat(64),
      occurredAt: new Date('2026-04-01T00:00:00Z'),
    });
    facts.findSeals.mockResolvedValue([
      { ledgerHash: 'q'.repeat(64), occurredAt: new Date('2026-04-02T00:00:00Z') },
      { ledgerHash: 'p'.repeat(64), occurredAt: new Date('2026-03-01T00:00:00Z') },
    ]);

    await service.lock(user, 'p-09', {}, context);

    expect(ledgerLocks.findChangedEntries).toHaveBeenCalledTimes(1);
    expect(notices.recordLocked).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ change: null, ledgerHash: HASH }),
    );
  });

  it('H18: the same hash as the last lock is dòng 1 again', async () => {
    tx.periodLockEvent.findFirst.mockResolvedValue({ ledgerHash: HASH, occurredAt: new Date() });

    await service.lock(user, 'p-09', {}, context);

    expect(ledgerLocks.findChangedEntries).not.toHaveBeenCalled();
    expect(notices.recordLocked).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ change: null }),
    );
  });

  it('H07: the last open period of the year locks the year', async () => {
    tx.accountingPeriod.count.mockResolvedValue(0);
    tx.fiscalYear.updateMany.mockResolvedValue({ count: 1 });

    await service.lock(user, 'p-09', {}, context);

    expect(tx.fiscalYear.updateMany).toHaveBeenCalledWith({
      where: { id: 'y-2025', status: ELockStatus.Open },
      data: { status: ELockStatus.Locked },
    });
  });

  it('E05: a transaction the database broke for a deadlock is made again', async () => {
    prisma.$transaction.mockImplementationOnce(() =>
      Promise.reject(
        new Prisma.PrismaClientKnownRequestError('deadlock', { code: 'P2034', clientVersion: '6' }),
      ),
    );

    await service.lock(user, 'p-09', {}, context);

    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    expect(ledgerLocks.reconcile).toHaveBeenCalledTimes(1);
  });

  it('4c: the preview alone names the accounts not settled; the lock never asks', async () => {
    const left = [{ accountId: 'a-5111', code: '5111', balance: 5_000_000 }];
    facts.findUnsettledAccounts.mockResolvedValue(left);

    const preview = await service.preview(user, 'p-09', context);
    expect(preview.unsettledAccounts).toEqual(left);
    expect(preview.areConditionsMet).toBe(true);
    facts.findUnsettledAccounts.mockClear();
    await service.lock(user, 'p-09', {}, context);

    expect(facts.findUnsettledAccounts).not.toHaveBeenCalled();
  });

  it('3, 3d, 3h: the preview reconciles and reads the conditions with that run', async () => {
    const preview = await service.preview(user, 'p-09', context);

    expect(ledgerLocks.reconcile).toHaveBeenCalledWith(
      expect.objectContaining({ companyId: 'hl', periodId: 'p-09', actorId: 'ktt' }),
    );
    expect(facts.findConditionFacts).toHaveBeenCalledWith(
      prisma,
      company,
      expect.anything(),
      'run-1',
    );
    expect(preview.conditions[2]).toMatchObject({
      reconciliation: { runId: 'run-1', isFinished: true, discrepancyCount: 0 },
    });
  });
});
