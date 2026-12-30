import { EJournalEntryKind, EJournalEntryOrigin } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { readInBatches } from '../../database/in-batches';
import { withFilePairs } from './journal-file-pairs.rules';
import { countSuggestionStatUses, ISuggestionStatUse } from './posting-suggestion.rules';

type TTx = Prisma.TransactionClient;

interface IStatWrite {
  companyId: string;
  /** What the write does: `1` when it posts, `-1` when it undoes a posting. */
  sign: 1 | -1;
  at: Date;
}

/** The entries a suggestion is learnt from: made by hand, or in the old books (UC 4.17). */
const COUNTED_ORIGINS = [EJournalEntryOrigin.Manual, EJournalEntryOrigin.EntryImport];

/** What an entry does to the statistics. */
export interface IStatChange extends IStatWrite {
  entryId: string;
}

/** What the entries of an import do to them, posted or cancelled together. */
export interface IStatBatchChange extends IStatWrite {
  entryIds: readonly string[];
}

const STAT_ENTRY_SELECT = {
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
      entryImportId: true,
      entryImportRow: true,
    },
  },
} satisfies Prisma.JournalEntrySelect;

type TStatEntry = Prisma.JournalEntryGetPayload<{ select: typeof STAT_ENTRY_SELECT }>;

const toStatEntry = ({ description, lines }: TStatEntry) => ({
  description,
  lines: withFilePairs(
    lines.map(({ partner, ...line }) => ({
      ...line,
      // A merge moved the pairs of the partner merged to the partner kept.
      partnerId: partner?.mergedIntoId ?? line.partnerId,
      debit: line.debit.toNumber(),
      credit: line.credit.toNumber(),
    })),
  ),
});

/**
 * `posting_suggestion_stats` (QT-43 b, data-design 3.14), what route 1.7 suggests from. Called in
 * the transaction of the write that posts, undoes or amends the entry, under the lock of the books
 * of the company: no other write of the company counts at the same time.
 *
 * Only a normal entry of `COUNTED_ORIGINS` counts, and none made from a payroll entry: what is
 * typed on it may say whose pay it is (QT-59 d), and whoever types the same words is given what it
 * holds. Taking away keeps `lastUsedAt` (what it was before cannot be told) and removes a pair no
 * longer used.
 */
@Injectable()
export class PostingSuggestionStatsService {
  async apply(tx: TTx, { entryId, ...write }: IStatChange): Promise<void> {
    await this.applyAll(tx, { ...write, entryIds: [entryId] });
  }

  private readCounted(tx: TTx, companyId: string, entryIds: string[]): Promise<TStatEntry[]> {
    return tx.journalEntry.findMany({
      where: {
        companyId,
        id: { in: [...entryIds] },
        kind: EJournalEntryKind.Normal,
        origin: { in: COUNTED_ORIGINS },
        payrollSourceMonth: null,
      },
      select: STAT_ENTRY_SELECT,
    });
  }

  /** The entries are read in batches, then one or two statements count them, however many they are. */
  async applyAll(tx: TTx, { companyId, entryIds, sign, at }: IStatBatchChange): Promise<void> {
    const entries = await readInBatches(entryIds, (batch) =>
      this.readCounted(tx, companyId, batch),
    );
    const uses = countSuggestionStatUses(entries.map(toStatEntry));
    if (uses.length === 0) {
      return;
    }
    if (sign === 1) {
      await this.add(tx, companyId, uses, at);
    } else {
      await this.takeAway(tx, companyId, uses);
    }
  }

  private async add(
    tx: TTx,
    companyId: string,
    uses: readonly ISuggestionStatUse[],
    at: Date,
  ): Promise<void> {
    await tx.$executeRaw`
      INSERT INTO "posting_suggestion_stats" AS "stat" (
        "id", "companyId", "normalizedDescription", "partnerId", "expenseItemId", "dimensionKey",
        "debitAccountId", "creditAccountId", "useCount", "lastUsedAt"
      )
      SELECT gen_random_uuid()::text, ${companyId}, "used"."normalizedDescription",
        "used"."partnerId", "used"."expenseItemId", "used"."dimensionKey",
        "used"."debitAccountId", "used"."creditAccountId", "used"."useCount", ${at}
      FROM UNNEST(
        ${uses.map(({ normalizedDescription }) => normalizedDescription)}::text[],
        ${uses.map(({ partnerId }) => partnerId)}::text[],
        ${uses.map(({ expenseItemId }) => expenseItemId)}::text[],
        ${uses.map(({ dimensionKey }) => dimensionKey)}::text[],
        ${uses.map(({ debitAccountId }) => debitAccountId)}::text[],
        ${uses.map(({ creditAccountId }) => creditAccountId)}::text[],
        ${uses.map(({ useCount }) => useCount)}::integer[]
      ) AS "used" ("normalizedDescription", "partnerId", "expenseItemId", "dimensionKey",
        "debitAccountId", "creditAccountId", "useCount")
      ON CONFLICT (
        "companyId", "normalizedDescription", "dimensionKey", "debitAccountId", "creditAccountId"
      ) DO UPDATE SET
        "useCount" = "stat"."useCount" + EXCLUDED."useCount",
        "lastUsedAt" = EXCLUDED."lastUsedAt"`;
  }

  private async takeAway(
    tx: TTx,
    companyId: string,
    uses: readonly ISuggestionStatUse[],
  ): Promise<void> {
    await tx.$executeRaw`
      UPDATE "posting_suggestion_stats" AS "stat"
      SET "useCount" = "stat"."useCount" - "undone"."useCount"
      FROM UNNEST(
        ${uses.map(({ normalizedDescription }) => normalizedDescription)}::text[],
        ${uses.map(({ dimensionKey }) => dimensionKey)}::text[],
        ${uses.map(({ debitAccountId }) => debitAccountId)}::text[],
        ${uses.map(({ creditAccountId }) => creditAccountId)}::text[],
        ${uses.map(({ useCount }) => useCount)}::integer[]
      ) AS "undone" ("normalizedDescription", "dimensionKey", "debitAccountId",
        "creditAccountId", "useCount")
      WHERE "stat"."companyId" = ${companyId}
        AND "stat"."normalizedDescription" = "undone"."normalizedDescription"
        AND "stat"."dimensionKey" = "undone"."dimensionKey"
        AND "stat"."debitAccountId" = "undone"."debitAccountId"
        AND "stat"."creditAccountId" = "undone"."creditAccountId"`;
    // Only those just taken from can be at 0: every write ends by removing them.
    await tx.postingSuggestionStat.deleteMany({ where: { companyId, useCount: { lte: 0 } } });
  }
}
