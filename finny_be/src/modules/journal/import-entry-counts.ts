import { EJournalEntryStatus } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IImportEntryCounts } from './import-state.rules';

/**
 * What became of the entries of an import, of payroll or of entries as `where` says. Hold the row of
 * the import first: of two people who each take away one of its last two entries, the second then
 * counts what the first left.
 */
export const countImportEntries = async (
  tx: Prisma.TransactionClient,
  where: Prisma.JournalEntryWhereInput,
): Promise<IImportEntryCounts> => {
  const groups = await tx.journalEntry.groupBy({ by: ['status'], where, _count: { _all: true } });
  const countOf = (status: EJournalEntryStatus): number =>
    groups.find((group) => group.status === status)?._count._all ?? 0;
  return {
    drafts: countOf(EJournalEntryStatus.Draft),
    posted: countOf(EJournalEntryStatus.Posted),
    reversed: countOf(EJournalEntryStatus.Reversed),
    cancelled: countOf(EJournalEntryStatus.Cancelled),
  };
};
