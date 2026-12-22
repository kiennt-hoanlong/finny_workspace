import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { BalanceReconciliationService } from './balance-reconciliation.service';
import { LedgerCheckRunsService } from './ledger-check-runs.service';
import { LedgerIncidentsService } from './ledger-incidents.service';
import { LedgerIntegrityCheckService } from './ledger-integrity-check.service';
import { PeriodLockService } from './period-lock.service';

describe('PeriodLockService.readConditions', () => {
  const tx = {
    accountingPeriod: { findFirstOrThrow: jest.fn() },
    journalEntry: { count: jest.fn() },
    balanceReconciliationRun: { findFirst: jest.fn() },
  };
  const incidents = { findOpen: jest.fn() };
  const service = new PeriodLockService(
    {} as PrismaService,
    {} as LedgerCheckRunsService,
    {} as BalanceReconciliationService,
    {} as LedgerIntegrityCheckService,
    incidents as unknown as LedgerIncidentsService,
  );
  const client = tx as unknown as Prisma.TransactionClient;

  beforeEach(() => {
    jest.clearAllMocks();
    tx.accountingPeriod.findFirstOrThrow.mockResolvedValue({
      id: 'p-01',
      startDate: new Date('2027-01-01T00:00:00Z'),
    });
    tx.journalEntry.count.mockResolvedValue(2);
    incidents.findOpen.mockResolvedValue([]);
  });

  it('FIN-02 QT-86 b: without a run (the weekly reminder) it reads the drafts and the incidents only', async () => {
    const conditions = await service.readConditions(client, {
      companyId: 'hl',
      periodId: 'p-01',
      runId: null,
    });

    expect(tx.balanceReconciliationRun.findFirst).not.toHaveBeenCalled();
    expect(conditions).toEqual({
      isMet: false,
      draftCount: 2,
      isReconciled: false,
      discrepancyCount: 0,
      openIncidents: [],
    });
  });

  it('with a run, it looks at that run', async () => {
    tx.balanceReconciliationRun.findFirst.mockResolvedValue({
      status: 'DONE',
      _count: { discrepancies: 0 },
    });

    const conditions = await service.readConditions(client, {
      companyId: 'hl',
      periodId: 'p-01',
      runId: 'run-1',
    });

    expect(tx.balanceReconciliationRun.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: 'run-1' }) as unknown }),
    );
    expect(conditions.isReconciled).toBe(true);
  });
});
