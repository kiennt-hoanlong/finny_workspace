import {
  EDocumentNumberSource,
  EJournalEntryInputMode,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalEntryInput,
  IJournalEntryLineInput,
  IJournalIssue,
  JOURNAL_LINES_MIN,
} from '@finny/shared';
import { isLineAmountValid } from './journal-issue.line.rules';
import type { ISavedReferences } from './journal-issue.reference.rules';
import type { IPostingVoucherType, TPeriodLookup } from './ledger-catalog.service';

const { Error: ERROR, Warning: WARNING } = EJournalIssueSeverity;

type TEntryLine = Pick<IJournalEntryLineInput, 'pairNo' | 'debit' | 'credit'>;

export interface IEntryIssueCheck {
  entry: Pick<
    IJournalEntryInput,
    | 'postingDate'
    | 'documentDate'
    | 'documentTypeId'
    | 'documentNumberSource'
    | 'documentNumber'
    | 'currencyCode'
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
  /** Whether the currency of the entry is in the catalogue and in use. */
  isCurrencyActive: boolean;
  /** What the entry pointed to before; left out for a new one. */
  saved?: Pick<ISavedReferences, 'isDraft' | 'currencyCode'>;
  /** Made by the system from its original (QT-21). */
  isReversal: boolean;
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
 * can be missing.
 */
const findDocumentIssues = ({ entry }: IEntryIssueCheck): IJournalIssue[] => {
  const isMissing: Record<(typeof DOCUMENT_FIELDS)[number], boolean> = {
    documentTypeId: entry.documentTypeId === null,
    documentNumber:
      entry.documentNumberSource === EDocumentNumberSource.Manual &&
      (entry.documentNumber === null || entry.documentNumber.trim() === ''),
    documentDate: entry.documentDate === null,
  };
  const missing: string[] = DOCUMENT_FIELDS.filter((field) => isMissing[field]);
  return missing.length === 0
    ? []
    : [{ code: EJournalIssueCode.DocumentInfoMissing, severity: WARNING, params: { missing } }];
};

/**
 * UC 4.2, 4e: the document type and the currency are in use. An entry in the books keeps those it
 * was posted with (its type cannot be changed at all, UC 4.5), and a reversal takes those of its
 * original whatever became of them.
 */
const findInactiveIssues = ({
  entry,
  voucherType,
  isCurrencyActive,
  saved,
  isReversal,
}: IEntryIssueCheck): IJournalIssue[] => {
  if (isReversal) {
    return [];
  }
  const isOnBooks = saved?.isDraft === false;
  const isCurrencyKept = isOnBooks && saved.currencyCode === entry.currencyCode;
  const refuse = (field: 'documentTypeId' | 'currencyCode', reference: string | null) => ({
    code: EJournalIssueCode.EntryReferenceInactive,
    severity: ERROR,
    field,
    params: { reference },
  });
  return [
    ...(entry.documentTypeId === null || voucherType?.isActive === true || isOnBooks
      ? []
      : [refuse('documentTypeId', voucherType?.code ?? null)]),
    ...(isCurrencyActive || isCurrencyKept ? [] : [refuse('currencyCode', entry.currencyCode)]),
  ];
};

/** What is wrong with the entry as a whole, and with its pairs. */
export const findEntryIssues = (check: IEntryIssueCheck): IJournalIssue[] => {
  const lines = check.entry.lines.map((line, index) => ({ ...line, lineNo: index + 1 }));
  return [
    ...findPeriodIssues(check),
    ...findBalanceIssues(lines),
    ...findLineCountIssues(lines),
    ...findPairIssues(check.entry.inputMode, lines),
    ...findDocumentIssues(check),
    ...findInactiveIssues(check),
  ];
};
