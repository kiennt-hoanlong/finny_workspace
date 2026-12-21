import { EJournalEntryKind, EJournalEntryOrigin } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { composeSuggestionStatKeys, ISuggestionStatKey } from './posting-suggestion.rules';

type TTx = Prisma.TransactionClient;

/** What an entry does to the statistics: `1` when it is posted, `-1` when that posting is undone. */
export interface IStatChange {
  companyId: string;
  entryId: string;
  sign: 1 | -1;
  at: Date;
}

const whereKey = (companyId: string, key: ISuggestionStatKey) => ({
  companyId,
  normalizedDescription: key.normalizedDescription,
  dimensionKey: key.dimensionKey,
  debitAccountId: key.debitAccountId,
  creditAccountId: key.creditAccountId,
});

/**
 * `posting_suggestion_stats` (QT-43 b, data-design 3.14), what route 1.7 suggests from. Called in
 * the transaction of the write that posts, undoes or amends the entry, under the lock of the books
 * of the company: no other write of the company counts at the same time.
 *
 * Only a normal entry made by hand counts. Taking away keeps `lastUsedAt` (what it was before
 * cannot be told) and removes a pair no longer used.
 */
@Injectable()
export class PostingSuggestionStatsService {
  async apply(tx: TTx, { companyId, entryId, sign, at }: IStatChange): Promise<void> {
    const entry = await tx.journalEntry.findFirst({
      where: { id: entryId, companyId },
      select: {
        kind: true,
        origin: true,
        description: true,
        lines: {
          orderBy: { lineNo: 'asc' },
          select: {
            lineNo: true,
            pairNo: true,
            accountId: true,
            debit: true,
            credit: true,
            partnerId: true,
            partner: { select: { mergedIntoId: true } },
            expenseItemId: true,
          },
        },
      },
    });
    if (
      entry === null ||
      entry.kind !== EJournalEntryKind.Normal ||
      entry.origin !== EJournalEntryOrigin.Manual
    ) {
      return;
    }
    const keys = composeSuggestionStatKeys(
      entry.description,
      entry.lines.map(({ partner, ...line }) => ({
        ...line,
        // A merge moved the pairs of the partner merged to the partner kept.
        partnerId: partner?.mergedIntoId ?? line.partnerId,
        debit: line.debit.toNumber(),
        credit: line.credit.toNumber(),
      })),
    );
    for (const key of keys) {
      if (sign === 1) {
        await this.add(tx, companyId, key, at);
      } else {
        await this.takeAway(tx, companyId, key);
      }
    }
  }

  private async add(tx: TTx, companyId: string, key: ISuggestionStatKey, at: Date): Promise<void> {
    await tx.postingSuggestionStat.upsert({
      where: {
        companyId_normalizedDescription_dimensionKey_debitAccountId_creditAccountId: whereKey(
          companyId,
          key,
        ),
      },
      create: { companyId, ...key, useCount: 1, lastUsedAt: at },
      update: { useCount: { increment: 1 }, lastUsedAt: at },
    });
  }

  private async takeAway(tx: TTx, companyId: string, key: ISuggestionStatKey): Promise<void> {
    const where = whereKey(companyId, key);
    await tx.postingSuggestionStat.updateMany({
      where,
      data: { useCount: { decrement: 1 } },
    });
    await tx.postingSuggestionStat.deleteMany({ where: { ...where, useCount: { lte: 0 } } });
  }
}
