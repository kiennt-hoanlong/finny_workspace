import {
  EApiErrorCode,
  EAuditAction,
  ELockStatus,
  EPeriodLedgerCheckOutcome,
  EPeriodLockAction,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { LedgerCatalogService } from '../journal/ledger-catalog.service';
import { PeriodLockService as LedgerPeriodLockService } from '../journal/period-lock.service';
import { PeriodFactsService } from './period-facts.service';
import { PeriodHistoryService } from './period-history.service';
import { PeriodNoticesService } from './period-notices.service';

const day = (value: string): Date => new Date(`${value}T00:00:00Z`);
const HASH = 'h'.repeat(64);

const periodRow = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'p-07',
  companyId: 'hl',
  fiscalYearId: 'y-2025',
  number: 7,
  startDate: day('2025-07-01'),
  endDate: day('2025-07-31'),
  status: ELockStatus.Locked,
  isPreLocked: false,
  lockedAt: new Date(),
  ledgerHash: HASH,
  lockedBy: { name: 'KTT' },
  fiscalYear: { year: 2025, fsIssuedOn: null, status: ELockStatus.Open },
  ...overrides,
});

const user = { id: 'ql', activeCompanyId: 'hl' } as IAuthUser;
const context = {} as IAuditContext;

describe('PeriodHistoryService', () => {
  const tx = {};
  const prisma = {
    periodLockEvent: { findMany: jest.fn() },
    $transaction: jest.fn(async (work: (client: Prisma.TransactionClient) => Promise<unknown>) =>
      work(tx as Prisma.TransactionClient),
    ),
  };
  const facts = { findOwn: jest.fn(), findCompany: jest.fn() };
  const ledgerLocks = { recomputeChecksum: jest.fn() };
  const catalog = { lockPeriods: jest.fn() };
  const notices = { recordLedgerMismatch: jest.fn(), dispatch: jest.fn() };
  const auditLog = { record: jest.fn() };
  const service = new PeriodHistoryService(
    prisma as unknown as PrismaService,
    facts as unknown as PeriodFactsService,
    ledgerLocks as unknown as LedgerPeriodLockService,
    catalog as unknown as LedgerCatalogService,
    notices as unknown as PeriodNoticesService,
    auditLog as unknown as AuditLogService,
  );

  const codeOf = async (promise: Promise<unknown>): Promise<EApiErrorCode | undefined> => {
    const error: unknown = await promise.catch((caught: unknown) => caught);
    return error instanceof AppException ? error.code : undefined;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    facts.findOwn.mockResolvedValue(periodRow());
    facts.findCompany.mockResolvedValue({ id: 'hl', name: 'Hoàn Long', firstPeriod: '2025-07' });
    notices.recordLedgerMismatch.mockResolvedValue(['n-4']);
  });

  it('H24: the history, newest first, with the changed books marked', async () => {
    const at = new Date('2026-04-01T00:00:00Z');
    prisma.periodLockEvent.findMany.mockResolvedValue([
      {
        id: 'l2',
        action: EPeriodLockAction.Lock,
        actor: { name: 'KTT' },
        occurredAt: at,
        reason: null,
        ledgerHash: 'b'.repeat(64),
        unclassifiedCashCount: 2,
        unclassifiedCashTotal: new Prisma.Decimal(7_500_000),
      },
      {
        id: 'l1',
        action: EPeriodLockAction.Lock,
        actor: { name: 'KTT' },
        occurredAt: at,
        reason: 'Khóa',
        ledgerHash: 'a'.repeat(64),
        unclassifiedCashCount: 0,
        unclassifiedCashTotal: new Prisma.Decimal(0),
      },
    ]);

    const history = await service.findHistory(user, 'p-07');

    expect(prisma.periodLockEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { periodId: 'p-07' }, orderBy: { occurredAt: 'desc' } }),
    );
    expect(history).toEqual([
      expect.objectContaining({
        id: 'l2',
        actorName: 'KTT',
        unclassifiedCashTotal: 7_500_000,
        isLedgerChanged: true,
      }),
      expect.objectContaining({ id: 'l1', reason: 'Khóa', isLedgerChanged: false }),
    ]);
  });

  it('H25, E19: books as they were at the lock match; nothing is written or sent', async () => {
    ledgerLocks.recomputeChecksum.mockResolvedValue(HASH);

    const result = await service.check(user, 'p-07', context);

    expect(ledgerLocks.recomputeChecksum).toHaveBeenCalledWith(prisma, 'hl', 'p-07');
    expect(result).toMatchObject({
      periodId: 'p-07',
      period: '2025-07',
      isMatched: true,
      outcome: EPeriodLedgerCheckOutcome.Matched,
    });
    expect(notices.recordLedgerMismatch).not.toHaveBeenCalled();
    expect(auditLog.record).not.toHaveBeenCalled();
  });

  it('H26, E32 (issue #37 "Chưa có FIN-21"): changed books are logged and told at every click', async () => {
    ledgerLocks.recomputeChecksum.mockResolvedValue('x'.repeat(64));

    const first = await service.check(user, 'p-07', context);
    await service.check(user, 'p-07', context);

    expect(first).toMatchObject({ isMatched: false, outcome: EPeriodLedgerCheckOutcome.Changed });
    expect(catalog.lockPeriods).toHaveBeenCalledWith(tx, 'hl', ['p-07']);
    expect(notices.recordLedgerMismatch).toHaveBeenCalledTimes(2);
    expect(notices.recordLedgerMismatch).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ period: '2025-07', fiscalYearId: 'y-2025', periodId: 'p-07' }),
    );
    expect(auditLog.record).toHaveBeenCalledWith(
      tx,
      context,
      expect.objectContaining({ action: EAuditAction.LedgerMismatch, objectId: 'p-07' }),
    );
    expect(notices.dispatch).toHaveBeenCalledWith(['n-4']);
  });

  it('M8: a period reopened, or locked again, as it is checked is not told as changed', async () => {
    ledgerLocks.recomputeChecksum.mockResolvedValue('x'.repeat(64));
    facts.findOwn
      .mockResolvedValueOnce(periodRow())
      .mockResolvedValueOnce(periodRow({ status: ELockStatus.Open, ledgerHash: null }))
      .mockResolvedValueOnce(periodRow())
      .mockResolvedValueOnce(periodRow({ ledgerHash: 'y'.repeat(64) }));

    expect(await codeOf(service.check(user, 'p-07', context))).toBe(EApiErrorCode.PeriodNotLocked);
    expect(await codeOf(service.check(user, 'p-07', context))).toBe(EApiErrorCode.PeriodNotLocked);
    expect(notices.recordLedgerMismatch).not.toHaveBeenCalled();
    expect(auditLog.record).not.toHaveBeenCalled();
  });

  it('R28: an open period has nothing to check; one locked from the start neither', async () => {
    facts.findOwn.mockResolvedValueOnce(periodRow({ status: ELockStatus.Open, ledgerHash: null }));
    expect(await codeOf(service.check(user, 'p-07', context))).toBe(EApiErrorCode.PeriodNotLocked);

    facts.findOwn.mockResolvedValueOnce(periodRow({ isPreLocked: true, ledgerHash: null }));
    expect(await codeOf(service.check(user, 'p-07', context))).toBe(EApiErrorCode.PeriodPreLocked);
    expect(ledgerLocks.recomputeChecksum).not.toHaveBeenCalled();
  });
});
