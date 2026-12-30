import { IJournalEntryImportOrigin, TJournalEntryImportMark } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  canDismissMark,
  IMarkedEntry,
  isMarkStanding,
  ISavedImportMark,
} from './entry-import-mark.rules';
import { importParamsSchema } from './entry-import-saved.rules';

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
   * For the page of an entry; `null` when no line of it came from a file. `visibleLineIds`: those
   * the reader sees one by one. What a file said of a line about pay is hidden with the line.
   */
  async findOrigin(
    db: TTx,
    entry: IImportedEntry,
    visibleLineIds: ReadonlySet<string>,
  ): Promise<IJournalEntryImportOrigin | null> {
    const lines = await db.journalEntryLine.findMany({
      where: { journalEntryId: entry.id, entryImportRow: { not: null } },
      orderBy: { lineNo: 'asc' },
      select: { id: true, entryImportRow: true, misaAccountCode: true },
    });
    const marks = await this.findStandingMarks(db, entry);
    if (lines.length === 0 && marks.length === 0) {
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
