import { IJournalEntryImportOrigin, IJournalIssue, TJournalEntryImportMark } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { readInBatches } from '../../database/in-batches';
import { toAppliedCreditDays } from '../partners/partner-credit-days.rules';
import { composeImportDueDate, SOURCES_WITH_CREDIT_DAYS } from './entry-import-due-date.rules';
import {
  blocksPosting,
  canDismissMark,
  IMarkedEntry,
  isMarkStanding,
  ISavedImportMark,
  TMarkPlace,
  toMarkIssue,
} from './entry-import-mark.rules';
import { importParamsSchema } from './entry-import-saved.rules';
import type { TSavedEntry } from './journal-entry-saved';
import { sideOfLine } from './journal-issue.line.rules';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

const FILE_OF_LINE = {
  entryImportId: true,
  entryImport: { select: { storedFile: { select: { fileName: true } } } },
} as const satisfies Prisma.JournalEntryLineSelect;

export const IMPORT_MARK_SELECT = {
  id: true,
  lineId: true,
  rowNo: true,
  code: true,
  params: true,
  dismissedAt: true,
  line: {
    select: {
      ...FILE_OF_LINE,
      partnerId: true,
      employeeId: true,
      fundSourceId: true,
      departmentId: true,
      expenseItemId: true,
      dueDate: true,
      account: {
        select: {
          code: true,
          tracksPartner: true,
          requiresEmployee: true,
          requiresCashSource: true,
          requiresDepartment: true,
          requiresExpenseItem: true,
          requiresProject: true,
          dueDateSource: true,
        },
      },
    },
  },
} as const satisfies Prisma.EntryImportMarkSelect;

type TMarkRow = Prisma.EntryImportMarkGetPayload<{ select: typeof IMPORT_MARK_SELECT }>;

export const toSavedMark = ({ code, params, line, dismissedAt }: TMarkRow): ISavedImportMark => ({
  code,
  params: importParamsSchema.parse(params),
  line,
  dismissedAt,
});

/** An entry, as far as what it has from a file goes. */
export interface IImportedEntry extends IMarkedEntry {
  id: string;
  entryImportId: string | null;
}

const CREDIT_DAYS = { receivableCreditDays: true, payableCreditDays: true } as const;

const termsSelectOf = (companyId: string) =>
  ({
    ...CREDIT_DAYS,
    companySettings: { where: { companyId }, select: CREDIT_DAYS },
  }) satisfies Prisma.PartnerSelect;

type TTermsRow = Prisma.PartnerGetPayload<{ select: ReturnType<typeof termsSelectOf> }>;

const toTerms = ({ companySettings: [setting], ...partner }: TTermsRow) =>
  toAppliedCreditDays(setting, partner);

/** Due dates given to lines that had none, by line. */
export type TImportDueDates = ReadonlyMap<string, Date>;

export const withDueDates = (entry: TSavedEntry, dueDates: TImportDueDates): TSavedEntry => ({
  ...entry,
  lines: entry.lines.map((line) => ({ ...line, dueDate: dueDates.get(line.id) ?? line.dueDate })),
});

/** Those of the lines of these entries. */
export const pickDueDates = (
  entries: readonly TSavedEntry[],
  dueDates: TImportDueDates,
): TImportDueDates => {
  const lineIds = new Set(entries.flatMap(({ lines }) => lines.map(({ id }) => id)));
  return new Map([...dueDates].filter(([lineId]) => lineIds.has(lineId)));
};

const isFromFile = ({ entryImportId, lines }: TSavedEntry): boolean =>
  entryImportId !== null || lines.some(({ entryImportRow }) => entryImportRow !== null);

/** Where the checks of a posting place a line. */
const findPlace = ({ lines }: TSavedEntry, lineId: string | null): TMarkPlace => {
  const index = lines.findIndex(({ id }) => id === lineId);
  const line = lines[index];
  if (line === undefined) {
    return {};
  }
  const { pairNo } = line;
  const side = sideOfLine({ debit: line.debit.toNumber(), credit: line.credit.toNumber() });
  const lineNo = index + 1;
  return pairNo === null || side === null ? { lineNo } : { lineNo, pairNo, side };
};

/** The file of a line merged into the entry; `null` for its own, and for one that is gone. */
export const findOtherFileName = (
  line: Pick<NonNullable<TMarkRow['line']>, 'entryImport' | 'entryImportId'> | null,
  { entryImportId }: Pick<IImportedEntry, 'entryImportId'>,
): string | null =>
  line === null || line.entryImportId === entryImportId
    ? null
    : (line.entryImport?.storedFile.fileName ?? null);

/** What the lines of an entry have from files of catch-up entries (UC 4.17). */
@Injectable()
export class EntryImportLinesService {
  /**
   * For the page of an entry; `null` when it is of no import and no line of it came from a file.
   * `visibleLineIds`: those the reader sees one by one. What a file said of a line about pay is
   * hidden with the line.
   */
  async findOrigin(
    db: TTx,
    entry: IImportedEntry,
    visibleLineIds: ReadonlySet<string>,
  ): Promise<Pick<IJournalEntryImportOrigin, 'lines' | 'marks'> | null> {
    const lines = await db.journalEntryLine.findMany({
      where: { journalEntryId: entry.id, entryImportRow: { not: null } },
      orderBy: { lineNo: 'asc' },
      select: { id: true, entryImportRow: true, misaAccountCode: true },
    });
    const marks = await this.findStandingMarks(db, entry);
    if (entry.entryImportId === null && lines.length === 0 && marks.length === 0) {
      return null;
    }
    return {
      lines: lines.flatMap(({ id, entryImportRow, misaAccountCode }) =>
        entryImportRow !== null && visibleLineIds.has(id)
          ? [{ lineId: id, rowNo: entryImportRow, misaAccountCode }]
          : [],
      ),
      marks: marks.filter(({ lineId }) => lineId === null || visibleLineIds.has(lineId)),
    };
  }

  /** By line: the file of the rows that another import than its own added to a draft (2k). */
  async findOtherFileNames(db: TTx, entries: readonly TSavedEntry[]): Promise<Map<string, string>> {
    const lines = await db.journalEntryLine.findMany({
      where: {
        journalEntryId: { in: entries.map(({ id }) => id) },
        AND: [
          { entryImportId: { not: null } },
          {
            entryImportId: { notIn: uniqueIds(entries.map(({ entryImportId }) => entryImportId)) },
          },
        ],
      },
      select: { id: true, ...FILE_OF_LINE },
    });
    return new Map(
      lines.flatMap(({ id, entryImport }) =>
        entryImport === null ? [] : [[id, entryImport.storedFile.fileName] as const],
      ),
    );
  }

  /**
   * 5a: the marks that keep drafts from being posted, by draft. A draft none of whose lines came
   * from a file has none. In a posting, call it once the drafts are held: so are their marks.
   */
  async findMarkIssues(
    db: TTx,
    entries: readonly TSavedEntry[],
  ): Promise<Map<string, IJournalIssue[]>> {
    const drafts = new Map(entries.filter(isFromFile).map((entry) => [entry.id, entry]));
    if (drafts.size === 0) {
      return new Map();
    }
    const rows = await db.entryImportMark.findMany({
      where: { journalEntryId: { in: [...drafts.keys()] }, dismissedAt: null },
      select: { ...IMPORT_MARK_SELECT, journalEntryId: true },
    });
    const issues = new Map<string, IJournalIssue[]>();
    for (const { journalEntryId, ...row } of rows) {
      const draft = drafts.get(journalEntryId);
      const mark = toSavedMark(row);
      if (draft === undefined || !blocksPosting(mark) || !isMarkStanding(mark, draft)) continue;
      const issue = toMarkIssue(mark, findPlace(draft, row.lineId));
      issues.set(journalEntryId, [...(issues.get(journalEntryId) ?? []), issue]);
    }
    return issues;
  }

  /**
   * "Hạn thanh toán của dòng nhập bù": what a line with no due date gets when it is posted, whether
   * it came from a file or was added by hand to a draft made of one: the form of such a draft fills
   * none in. The partner goes by the terms of the one it was merged into. A posting makes the
   * checksum of the entry with them, and writes them with `writeDueDates`.
   */
  async findDueDates(
    db: TTx,
    companyId: string,
    entries: readonly TSavedEntry[],
  ): Promise<TImportDueDates> {
    const entryIds = entries.filter(isFromFile).map(({ id }) => id);
    if (entryIds.length === 0) {
      return new Map();
    }
    const terms = termsSelectOf(companyId);
    const lines = await readInBatches(entryIds, (batch) =>
      db.journalEntryLine.findMany({
        where: {
          journalEntryId: { in: batch },
          OR: [
            { entryImportRow: { not: null } },
            { journalEntry: { entryImportId: { not: null } } },
          ],
          dueDate: null,
          account: { dueDateSource: { in: SOURCES_WITH_CREDIT_DAYS } },
        },
        select: {
          id: true,
          account: { select: { dueDateSource: true } },
          partner: { select: { ...terms, mergedInto: { select: terms } } },
          journalEntry: { select: { postingDate: true, documentDate: true } },
        },
      }),
    );
    return new Map(
      lines.map(({ id, account, partner, journalEntry: { postingDate, documentDate } }) => {
        const kept = partner?.mergedInto ?? partner;
        const dueDate = composeImportDueDate({
          dueDateSource: account.dueDateSource,
          postingDate: fromDateColumn(postingDate),
          documentDate: documentDate === null ? null : fromDateColumn(documentDate),
          terms: kept === null ? null : toTerms(kept),
        });
        return [id, toDateColumn(dueDate)];
      }),
    );
  }

  /** One statement, however many lines there are. */
  async writeDueDates(tx: TTx, dueDates: TImportDueDates): Promise<void> {
    if (dueDates.size === 0) {
      return;
    }
    const days = [...dueDates.values()].map(fromDateColumn);
    await tx.$executeRaw`
      UPDATE "journal_entry_lines" AS "line"
      SET "dueDate" = "due"."day"::date
      FROM UNNEST(${[...dueDates.keys()]}::text[], ${days}::text[]) AS "due" ("id", "day")
      WHERE "line"."id" = "due"."id"`;
  }

  private async findStandingMarks(
    db: TTx,
    entry: IImportedEntry,
  ): Promise<TJournalEntryImportMark[]> {
    const rows = await db.entryImportMark.findMany({
      where: { journalEntryId: entry.id, dismissedAt: null },
      orderBy: [{ rowNo: 'asc' }, { line: { lineNo: 'asc' } }, { code: 'asc' }],
      select: IMPORT_MARK_SELECT,
    });
    return rows.flatMap((row) => {
      const mark = toSavedMark(row);
      if (!isMarkStanding(mark, entry)) {
        return [];
      }
      return [
        {
          id: row.id,
          lineId: row.lineId,
          fileName: findOtherFileName(row.line, entry),
          rowNo: row.rowNo,
          code: row.code,
          params: mark.params,
          canBeDismissed: canDismissMark(mark),
        },
      ];
    });
  }
}
