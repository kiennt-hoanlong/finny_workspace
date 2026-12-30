import {
  EJournalIssueCode,
  IEntryImportIssue,
  IEntryImportNumberRange,
  IEntryImportPosting,
  IJournalIssue,
} from '@finny/shared';
import { z } from 'zod';
import type { IRefusedDraft } from './journal-batch-check.service';
import type { IPostedDraft } from './journal-batch-posting.service';
import type { TSavedEntry } from './journal-entry-saved';

type TOrderedEntry = Pick<TSavedEntry, 'postingDate' | 'entryImportRow'>;

/** "Thứ tự cấp là ngày hạch toán, rồi thứ tự dòng trong tệp". */
export const compareForNumbers = (a: TOrderedEntry, b: TOrderedEntry): number =>
  a.postingDate.getTime() - b.postingDate.getTime() ||
  (a.entryImportRow ?? 0) - (b.entryImportRow ?? 0);

/**
 * What a posting did, `null` when it posted nothing: the first and the last number of each fiscal
 * year, which follow one another in it. `posted` is in the order the numbers were given.
 */
export const describePosting = (
  posted: readonly IPostedDraft[],
  drafts: readonly Pick<TSavedEntry, 'id' | 'fiscalYearId'>[],
): IEntryImportPosting | null => {
  if (posted.length === 0) {
    return null;
  }
  const yearOf = new Map(drafts.map(({ id, fiscalYearId }) => [id, fiscalYearId]));
  const ranges = new Map<string, IEntryImportNumberRange>();
  posted.forEach(({ id, entryNumber }) => {
    const year = yearOf.get(id) ?? '';
    const first = ranges.get(year)?.first ?? entryNumber;
    ranges.set(year, { first, last: entryNumber });
  });
  return { postedCount: posted.length, entryNumbers: [...ranges.values()] };
};

const loggedPostingSchema = z.object({
  entryCount: z.number(),
  entryNumbers: z.array(z.object({ first: z.string(), last: z.string() })),
});

/** The posting as the log of the import keeps it (`EntryImportStateService.markPosted`). */
export const readLoggedPosting = (after: unknown): IEntryImportPosting | null => {
  const { data } = loggedPostingSchema.safeParse(after);
  return data === undefined
    ? null
    : { postedCount: data.entryCount, entryNumbers: data.entryNumbers };
};

/** The rows of a file, where the sentences of an import point: of its own, or of another one. */
export interface IImportRowPlace {
  rowNo: number;
  /** `null`: the file of the import. */
  fileName: string | null;
}

type TIssueDraft = Pick<TSavedEntry, 'id' | 'documentNumber' | 'entryImportRow'> & {
  lines: readonly Pick<TSavedEntry['lines'][number], 'id' | 'entryImportRow'>[];
};

/**
 * "Mỗi lỗi mở đầu bằng số chứng từ và dòng của tệp chứa lỗi": the row of the line at fault. What is
 * wrong with the whole draft, or with a line typed in Finny, goes by the first row of its document.
 */
const findRowPlace = (
  { entryImportRow, lines }: TIssueDraft,
  { lineNo }: Pick<IJournalIssue, 'lineNo'>,
  fileNames: ReadonlyMap<string, string>,
): IImportRowPlace => {
  const line = lineNo === undefined ? undefined : lines[lineNo - 1];
  return line === undefined || line.entryImportRow === null
    ? { rowNo: entryImportRow ?? 0, fileName: null }
    : { rowNo: line.entryImportRow, fileName: fileNames.get(line.id) ?? null };
};

/**
 * QT-59 d: what is wrong with a line about pay, as a reader who sees nobody's may be told: not whom
 * the file names there, nor their department.
 */
const hidePay = (issue: IJournalIssue): IJournalIssue => {
  if (issue.code === EJournalIssueCode.ImportMarkStanding) {
    return { ...issue, params: {} };
  }
  return issue.code === EJournalIssueCode.LineReferenceInactive
    ? { ...issue, params: { ...issue.params, reference: null } }
    : issue;
};

/** What the reader of the issues may be told, and where the lines come from. */
export interface IImportIssueContext {
  /** By line, those of the lines that came from another file. */
  fileNames: ReadonlyMap<string, string>;
  /** The lines about pay; none when the reader sees it. */
  hiddenLineIds: ReadonlySet<string>;
}

/** The sentences name the row, not the line of the draft: the same one of its two lines is one. */
const composeKey = ({ entryId, rowNo, fileName, issue }: IEntryImportIssue): string =>
  JSON.stringify([entryId, rowNo, fileName, issue.code, issue.field ?? '', issue.params ?? {}]);

/** A row of the list, with the line of the draft it is about; `null`: the whole draft. */
export interface IPlacedImportIssue {
  lineId: string | null;
  row: IEntryImportIssue;
}

/** 5a: what keeps each draft from being posted, in the order of the file. */
export const placeImportIssues = (
  refused: readonly IRefusedDraft[],
  drafts: readonly TIssueDraft[],
  { fileNames, hiddenLineIds }: IImportIssueContext,
): IPlacedImportIssue[] => {
  const issuesOf = new Map(refused.map(({ id, issues }) => [id, issues]));
  const placed = drafts.flatMap((draft) =>
    (issuesOf.get(draft.id) ?? []).map((issue): IPlacedImportIssue => {
      const line = issue.lineNo === undefined ? undefined : draft.lines[issue.lineNo - 1];
      const lineId = line?.id ?? null;
      return {
        lineId,
        row: {
          entryId: draft.id,
          documentNumber: draft.documentNumber,
          ...findRowPlace(draft, issue, fileNames),
          issue: lineId !== null && hiddenLineIds.has(lineId) ? hidePay(issue) : issue,
        },
      };
    }),
  );
  return [...new Map(placed.map((each) => [composeKey(each.row), each])).values()];
};
