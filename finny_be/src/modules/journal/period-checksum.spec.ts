import { EJournalEntryStatus } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { computeEntryChecksum } from './journal-entry-checksum.rules';
import { computePeriodChecksum, FIRST_PERIOD_CHECKSUM } from './ledger-integrity.rules';
import { readPeriodChecksum, recomputePeriodChecksum } from './period-checksum';

jest.mock('./journal-entry-checksum.rules', () => ({
  CHECKSUM_VERSION: 1,
  computeEntryChecksum: jest.fn((entry: { id: string }) => `rows-of-${entry.id}`),
}));

describe('the checksum of a period (FIN-02 QT-22, FIN-13 QT-31 b)', () => {
  const findFirst = jest.fn();
  const findMany = jest.fn();
  const tx = {
    accountingPeriod: { findFirst },
    journalEntry: { findMany },
  } as unknown as Prisma.TransactionClient;
  const period = { id: 'p-07', startDate: new Date('2025-07-01T00:00:00Z') };
  const entries = [
    {
      id: 'e1',
      entryNumber: 'BT-2025-00001',
      status: EJournalEntryStatus.Posted,
      checksum: 'kept-1',
      lines: [],
    },
    {
      id: 'e2',
      entryNumber: 'BT-2025-00002',
      status: EJournalEntryStatus.Cancelled,
      checksum: 'kept-2',
      lines: [],
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    findFirst.mockResolvedValue({ ledgerHash: 'a'.repeat(64) });
    findMany.mockResolvedValue(entries);
  });

  it('H37: the lock chains the checksums kept on the entries', async () => {
    expect(await readPeriodChecksum(tx, 'hl', period)).toBe(
      computePeriodChecksum('a'.repeat(64), entries),
    );
    expect(computeEntryChecksum).not.toHaveBeenCalled();
  });

  it('H26: "Kiểm tra sổ" chains each checksum worked out again from the rows, in the same form', async () => {
    const hash = await recomputePeriodChecksum(tx, 'hl', period);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { companyId: 'hl', periodId: 'p-07', entryNumberSeq: { not: null } },
        orderBy: { entryNumberSeq: 'asc' },
      }),
    );
    expect(computeEntryChecksum).toHaveBeenCalledTimes(1);
    expect(hash).toBe(
      computePeriodChecksum('a'.repeat(64), [
        {
          entryNumber: 'BT-2025-00001',
          status: EJournalEntryStatus.Posted,
          checksum: 'rows-of-e1',
        },
        { entryNumber: 'BT-2025-00002', status: EJournalEntryStatus.Cancelled, checksum: null },
      ]),
    );
  });

  it('H37: books untouched since the lock give the same checksum both ways', async () => {
    findMany.mockResolvedValue([
      { ...entries[0], checksum: 'rows-of-e1' },
      { ...entries[1], checksum: 'rows-of-e2' },
    ]);

    expect(await recomputePeriodChecksum(tx, 'hl', period)).toBe(
      await readPeriodChecksum(tx, 'hl', period),
    );
  });

  it('QT-22 j: with no period before, both follow 64 zeros', async () => {
    findFirst.mockResolvedValue(null);
    findMany.mockResolvedValue([]);

    expect(await recomputePeriodChecksum(tx, 'hl', period)).toBe(
      computePeriodChecksum(FIRST_PERIOD_CHECKSUM, []),
    );
  });
});
