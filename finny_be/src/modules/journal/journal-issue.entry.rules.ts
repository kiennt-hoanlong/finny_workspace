import {
  EDocumentNumberSource,
  EJournalEntryInputMode,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalEntryInput,
  IJournalEntryLineInput,
  IJournalIssue,
  JOURNAL_LINES_MIN,
} from '@finny/shared';
import { isLineAmountValid } from './journal-issue.line.rules';
import type { IPostingVoucherType, TPeriodLookup } from './ledger-catalog.service';

const { Error: ERROR, Warning: WARNING } = EJournalIssueSeverity;

type TEntryLine = Pick<IJournalEntryLineInput, 'pairNo' | 'debit' | 'credit'>;

/** The entry a reversal turns around (QT-21). */
export interface IReversalOriginal {
  status: EJournalEntryStatus;
  /** Quoted by the sentence of UC 4.4 exception 6h. */
  entryNumber: string | null;
}

export interface IEntryIssueCheck {
  entry: Pick<
    IJournalEntryInput,
    | 'postingDate'
    | 'documentDate'
    | 'documentTypeId'
    | 'documentNumberSource'
    | 'documentNumber'
    | 'inputMode'
  > & {
    /** In the order of their `lineNo`, from 1. */
    lines: readonly TEntryLine[];
  };
  period: TPeriodLookup;
  /** `companies.firstPeriodStart`: quoted when the posting date is before it. */
  firstPeriodStart: string | null;
  /** The type `documentTypeId` names; `null` when the entry names none, or one that is not found. */
  voucherType: IPostingVoucherType | null;
  /** `null` unless the entry is a reversal. */
  reversalOf: IReversalOriginal | null;
}

/** A period as the sentences name it, `YYYY-MM`: FIN-02 makes one a month. */
const toPeriodLabel = (day: string): string => day.slice(0, 7);

/**
 * QT-01, QT-02 (UC 4.2 exceptions 9b, 9c; UC 4.4 step 3). Not even a draft goes to a locked period;
 * how far back the date is does not count (QT-02 b).
 */
const findPeriodIssues = ({
  entry,
  period,
  firstPeriodStart,
}: IEntryIssueCheck): IJournalIssue[] => {
  const place = { severity: ERROR, field: 'postingDate' };
  const date = entry.postingDate;
  if (period.period !== null) {
    return period.period.isOpen
      ? []
      : [
          {
            ...place,
            code: EJournalIssueCode.PeriodNotOpen,
            params: { period: toPeriodLabel(period.period.startDate) },
          },
        ];
  }
  if (period.issue === EJournalIssueCode.PeriodNotFound) {
    return [{ ...place, code: period.issue, params: { date } }];
  }
  const firstPeriod = firstPeriodStart === null ? null : toPeriodLabel(firstPeriodStart);
  return [{ ...place, code: period.issue, params: { date, firstPeriod } }];
};

const sum = (amounts: readonly number[]): number =>
  amounts.reduce((total, amount) => total + amount, 0);

/** QT-03 (exception 9d): a difference of one dong refuses the draft as well. */
const findBalanceIssues = (lines: readonly TEntryLine[]): IJournalIssue[] => {
  const difference = Math.abs(
    sum(lines.map(({ debit }) => debit)) - sum(lines.map(({ credit }) => credit)),
  );
  return difference === 0
    ? []
    : [{ code: EJournalIssueCode.EntryUnbalanced, severity: ERROR, params: { difference } }];
};

/** QT-04: an entry has two lines at least. */
const findLineCountIssues = (lines: readonly TEntryLine[]): IJournalIssue[] =>
  lines.length < JOURNAL_LINES_MIN
    ? [{ code: EJournalIssueCode.EntryTooFewLines, severity: ERROR }]
    : [];

interface IPlacedLine extends TEntryLine {
  lineNo: number;
}

/** Two lines of one side each that balance: one debit and one credit of the same amount. */
const isPair = (lines: readonly IPlacedLine[]): boolean =>
  lines.length === 2 &&
  lines.every(isLineAmountValid) &&
  sum(lines.map(({ debit }) => debit)) === sum(lines.map(({ credit }) => credit));

const composePairIssue = (lineNo: number, pairNo?: number): IJournalIssue => ({
  code: EJournalIssueCode.PairInvalid,
  severity: ERROR,
  lineNo,
  ...(pairNo === undefined ? {} : { pairNo }),
});

/**
 * UC 4.2 step 4: typed as "Cặp Nợ Có", every line is half of a pair. Typed line by line, no line
 * is: `splitIntoPairs` reads the pair numbers whatever the mode says, so a stray one would pair
 * lines nobody paired. A pair is placed at its first line.
 */
const findPairIssues = (
  inputMode: EJournalEntryInputMode,
  lines: readonly IPlacedLine[],
): IJournalIssue[] => {
  if (inputMode === EJournalEntryInputMode.Line) {
    return lines.flatMap(({ lineNo, pairNo }) =>
      pairNo === null ? [] : [composePairIssue(lineNo, pairNo)],
    );
  }
  const pairs = new Map<number, IPlacedLine[]>();
  const unpaired: IJournalIssue[] = [];
  lines.forEach((line) => {
    if (line.pairNo === null) {
      unpaired.push(composePairIssue(line.lineNo));
      return;
    }
    pairs.set(line.pairNo, [...(pairs.get(line.pairNo) ?? []), line]);
  });
  const broken = [...pairs]
    .filter(([, pair]) => !isPair(pair))
    .map(([pairNo, pair]) =>
      composePairIssue(Math.min(...pair.map(({ lineNo }) => lineNo)), pairNo),
    );
  return [...unpaired, ...broken];
};

const DOCUMENT_FIELDS = ['documentTypeId', 'documentNumber', 'documentDate'] as const;

/**
 * QT-09 (UC 4.4 exception 5a): the type, the number and the date of the document. A draft may lack
 * them (UC 4.2 step 9). A number the system gives is given at posting, so only one left to the user
 * can be missing. A type that is out of use is no type to post with, but for a reversal, which takes
 * the one of its original (UC 4.5, reversal step 2).
 */
const findDocumentIssues = ({
  entry,
  voucherType,
  reversalOf,
}: IEntryIssueCheck): IJournalIssue[] => {
  const isTypeUsable = voucherType !== null && (voucherType.isActive || reversalOf !== null);
  const isMissing: Record<(typeof DOCUMENT_FIELDS)[number], boolean> = {
    documentTypeId: !isTypeUsable,
    documentNumber:
      entry.documentNumberSource === EDocumentNumberSource.Manual &&
      (entry.documentNumber === null || entry.documentNumber.trim() === ''),
    documentDate: entry.documentDate === null,
  };
  const missing: string[] = DOCUMENT_FIELDS.filter((field) => isMissing[field]);
  if (missing.length === 0) {
    return [];
  }
  // A type that is not found cannot be saved on the entry at all.
  const namesNoType = entry.documentTypeId !== null && voucherType === null;
  return [
    {
      code: EJournalIssueCode.DocumentInfoMissing,
      severity: namesNoType ? ERROR : WARNING,
      params: { missing },
    },
  ];
};

/**
 * QT-21 g (UC 4.4 exception 6h): the draft of a reversal is of no use once its original is no longer
 * posted. Saving it again changes nothing in the books, so only posting is refused.
 */
const findReversalIssues = ({ reversalOf }: IEntryIssueCheck): IJournalIssue[] =>
  reversalOf === null || reversalOf.status === EJournalEntryStatus.Posted
    ? []
    : [
        {
          code: EJournalIssueCode.ReversalOriginalNotPosted,
          severity: WARNING,
          params: { originalEntryNumber: reversalOf.entryNumber },
        },
      ];

/** What is wrong with the entry as a whole, and with its pairs. */
export const findEntryIssues = (check: IEntryIssueCheck): IJournalIssue[] => {
  const lines = check.entry.lines.map((line, index) => ({ ...line, lineNo: index + 1 }));
  return [
    ...findPeriodIssues(check),
    ...findBalanceIssues(lines),
    ...findLineCountIssues(lines),
    ...findPairIssues(check.entry.inputMode, lines),
    ...findDocumentIssues(check),
    ...findReversalIssues(check),
  ];
};
