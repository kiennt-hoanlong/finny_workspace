import { Prisma } from '@prisma/client';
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
