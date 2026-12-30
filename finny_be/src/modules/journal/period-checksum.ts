import { EJournalEntryStatus } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { readInBatches } from '../../database/in-batches';
import { computeEntryChecksum } from './journal-entry-checksum.rules';
import { SAVED_ENTRY_SELECT, TSavedEntry } from './journal-entry-saved';
import { computePeriodChecksum, FIRST_PERIOD_CHECKSUM } from './ledger-integrity.rules';

/**
 * "Mã kiểm tra sổ" of a period as the books give it now: from its numbered entries and the checksum
 * kept on the period before it. Locking a period and checking it both take it from here, so that
 * they cannot disagree on how it is made.
 */
export const readPeriodChecksum = async (
  tx: Prisma.TransactionClient,
  companyId: string,
  period: { id: string; startDate: Date },
): Promise<string> => {
  const previous = await tx.accountingPeriod.findFirst({
    where: { companyId, startDate: { lt: period.startDate } },
    orderBy: { startDate: 'desc' },
    select: { ledgerHash: true },
  });
  const entries = await tx.journalEntry.findMany({
    where: { companyId, periodId: period.id, entryNumberSeq: { not: null } },
    orderBy: { entryNumberSeq: 'asc' },
    select: { entryNumber: true, status: true, checksum: true },
  });
  return computePeriodChecksum(previous?.ledgerHash ?? FIRST_PERIOD_CHECKSUM, entries);
};

/** All that the checksum of a period takes of an entry, its own worked out again from its rows. */
const recomputeEntry = (entry: TSavedEntry) => ({
  entryNumber: entry.entryNumber,
  status: entry.status,
  checksum:
    entry.status === EJournalEntryStatus.Cancelled
      ? null
      : computeEntryChecksum(entry, entry.lines),
});

/**
 * The same checksum, each entry's own worked out again from the rows the books hold now
 * (FIN-02 QT-22 g, h, "Kiểm tra sổ"): a line changed outside Finny makes it differ from what the
 * lock kept, which `readPeriodChecksum` would not see. The period before gives the checksum kept on
 * it, as for the lock.
 */
export const recomputePeriodChecksum = async (
  tx: Prisma.TransactionClient,
  companyId: string,
  period: { id: string; startDate: Date },
): Promise<string> => {
  const previous = await tx.accountingPeriod.findFirst({
    where: { companyId, startDate: { lt: period.startDate } },
    orderBy: { startDate: 'desc' },
    select: { ledgerHash: true },
  });
  const byNumber = { entryNumberSeq: 'asc' } as const;
  const numbered = await tx.journalEntry.findMany({
    where: { companyId, periodId: period.id, entryNumberSeq: { not: null } },
    orderBy: byNumber,
    select: { id: true },
  });
  const entries = await readInBatches(
    numbered.map(({ id }) => id),
    async (batch) => {
      const rows = await tx.journalEntry.findMany({
        where: { companyId, id: { in: batch } },
        orderBy: byNumber,
        select: SAVED_ENTRY_SELECT,
      });
      return rows.map(recomputeEntry);
    },
  );
  return computePeriodChecksum(previous?.ledgerHash ?? FIRST_PERIOD_CHECKSUM, entries);
};
