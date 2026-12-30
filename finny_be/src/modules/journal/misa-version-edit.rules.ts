import {
  EJournalEntryInputMode,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalIssue,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { sortJournalIssues } from './journal-issue.rules';
import type { IPostingVoucherType } from './ledger-catalog.service';

/** What `putPairsInOrder` reads of a line. */
interface IPlacedLine {
  lineNo: number;
  pairNo: number | null;
  debit: Prisma.Decimal;
}

/**
 * The lines of an entry typed as "Cặp Nợ Có" in the places the form gives them: the pairs numbered
 * from 1, the debit of each before its credit. Those of a reversal are the other way around: they
 * keep the places of the lines they turn around.
 */
export const putPairsInOrder = <TLine extends IPlacedLine>(lines: readonly TLine[]): TLine[] => {
  const pairs = new Map<number | null, TLine[]>();
  lines.forEach((line) => {
    pairs.set(line.pairNo, [...(pairs.get(line.pairNo) ?? []), line]);
  });
  return [...pairs.values()]
    .flatMap((pair, index) =>
      pair
        .sort((a, b) => b.debit.comparedTo(a.debit))
        .map((line) => ({ ...line, pairNo: index + 1 })),
    )
    .map((line, index) => ({ ...line, lineNo: index + 1 }));
};

/** An entry with its lines where the form gives them back (`putPairsInOrder`). */
export const inFormOrder = <
  TEntry extends { inputMode: EJournalEntryInputMode; lines: IPlacedLine[] },
>(
  entry: TEntry,
): TEntry =>
  entry.inputMode === EJournalEntryInputMode.Pair
    ? { ...entry, lines: putPairsInOrder(entry.lines) }
    : entry;

/** A line as far as its due date goes, as `YYYY-MM-DD`. One the form added has no id. */
interface IDueLine {
  id?: string;
  lineNo: number;
  dueDate: string | null;
}

/** The entry as it was before the edit. */
interface ISavedDueDates {
  documentDate: string | null;
  lines: readonly Pick<IDueLine, 'id' | 'dueDate'>[];
}

/**
 * The numbers of the lines that may be due before the document date, since the edit leaves their due
 * date as it is: those that were already and, of a reversal, every one. It has the due dates of the
 * entry it turns around, whatever day it is made on or moved to: 9j is of what is typed.
 */
export const findKeptEarlyDueLines = (
  lines: readonly IDueLine[],
  { documentDate, lines: savedLines }: ISavedDueDates,
  { isReversal }: Pick<IMisaIssueCheck, 'isReversal'>,
): ReadonlySet<number> => {
  const isLeft = (dueDate: string): boolean =>
    isReversal || (documentDate !== null && dueDate < documentDate);
  const left = new Map(
    savedLines
      .filter(({ dueDate }) => dueDate !== null && isLeft(dueDate))
      .map(({ id, dueDate }) => [id, dueDate]),
  );
  return new Set(
    lines
      .filter(({ id, dueDate }) => dueDate !== null && left.get(id) === dueDate)
      .map(({ lineNo }) => lineNo),
  );
};

/** The period an entry has in the MISA version, by its first and last day. */
export interface IMisaPeriod {
  startDate: string;
  endDate: string;
}

export interface IMisaIssueCheck {
  postingDate: string;
  period: IMisaPeriod;
  /** The level "Chặn" of an account does not hold for an entry that turns another around (QT-68). */
  isReversal: boolean;
  documentTypeId: string | null;
  /** The type `documentTypeId` names; `null` when it names none, or one that is not found. */
  documentType: Pick<IPostingVoucherType, 'code' | 'isActive'> | null;
  /** The one the entry had. */
  savedDocumentTypeId: string | null;
  /** `findKeptEarlyDueLines`. */
  keptEarlyDueLines: ReadonlySet<number>;
}

const PERIOD_CODES: ReadonlySet<IJournalIssue['code']> = new Set([
  EJournalIssueCode.PeriodNotOpen,
  EJournalIssueCode.PeriodNotFound,
  EJournalIssueCode.PeriodBeforeFirst,
]);

/** What the checks of a draft find, and the MISA version does not mind. */
const isLeftOut = (
  { code, field, lineNo }: IJournalIssue,
  { isReversal, keptEarlyDueLines }: IMisaIssueCheck,
): boolean =>
  PERIOD_CODES.has(code) ||
  field === 'documentNumber' ||
  (isReversal && code === EJournalIssueCode.LineAccountManualBlocked) ||
  (code === EJournalIssueCode.LineDueDateBeforeDocumentDate &&
    lineNo !== undefined &&
    keptEarlyDueLines.has(lineNo));

/** UC 4.18, 4b: the entry stays in its period, locked or not. */
const findPeriodIssues = ({ postingDate, period }: IMisaIssueCheck): IJournalIssue[] =>
  postingDate >= period.startDate && postingDate <= period.endDate
    ? []
    : [
        {
          code: EJournalIssueCode.PostingDateOutsidePeriod,
          severity: EJournalIssueSeverity.Error,
          field: 'postingDate',
          params: {
            period: period.startDate.slice(0, 7),
            from: period.startDate,
            to: period.endDate,
          },
        },
      ];

/**
 * UC 4.2, 4e. The checks do not ask it of an entry on the books, whose type never changes there
 * (UC 4.5): here another one can be chosen, among those in use.
 */
const findDocumentTypeIssues = ({
  documentTypeId,
  documentType,
  savedDocumentTypeId,
}: IMisaIssueCheck): IJournalIssue[] =>
  documentTypeId === null ||
  documentTypeId === savedDocumentTypeId ||
  documentType?.isActive === true
    ? []
    : [
        {
          code: EJournalIssueCode.EntryReferenceInactive,
          severity: EJournalIssueSeverity.Error,
          field: 'documentTypeId',
          params: { reference: documentType?.code ?? null },
        },
      ];

/**
 * UC 4.18 bước 4: what the checks find in the content sent, each issue refusing it, as an amendment
 * is refused (UC 4.5, 4a). What a line already pointed to stays, even out of use since: the checks
 * leave it to an entry on the books. Of what they find,
 * - the period may be locked, and it is the one the entry has already (4b)
 * - the document number is whatever the accountant types: the sequences and the numbers already
 *   taken are those of the original books
 * - a reversal goes on the accounts closed to entries made by hand
 * - a due date before the document date stays where it was so already.
 */
export const findMisaIssues = (
  issues: readonly IJournalIssue[],
  check: IMisaIssueCheck,
): IJournalIssue[] => {
  const refusing = issues
    .filter((issue) => !isLeftOut(issue, check))
    .map((issue) => ({ ...issue, severity: EJournalIssueSeverity.Error }));
  return sortJournalIssues([
    ...findPeriodIssues(check),
    ...findDocumentTypeIssues(check),
    ...refusing,
  ]);
};
