import {
  ACCOUNTING_CURRENCY,
  EJournalBlockerCode,
  EJournalEntryOrigin,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalEntryInput,
  IJournalEntryLineInput,
  IJournalIssue,
} from '@finny/shared';
import { findCurrencyIssues } from './journal-issue.currency.rules';
import { findEntryIssues } from './journal-issue.entry.rules';
import { findLineIssues, sideOfLine } from './journal-issue.line.rules';
import { ISavedReferences } from './journal-issue.reference.rules';
import { composeContraAccountText, IContraLine } from './journal-pairs.rules';
import type {
  ILineReferences,
  IPostingAccount,
  IPostingVoucherType,
  TPeriodLookup,
} from './ledger-catalog.service';

/** What the checks read of an entry: the form sends it all, posting reads it back from the books. */
export type TIssueEntry = Pick<
  IJournalEntryInput,
  | 'postingDate'
  | 'documentDate'
  | 'documentTypeId'
  | 'documentNumberSource'
  | 'documentNumber'
  | 'currencyCode'
  | 'inputMode'
> & {
  /** The `lineNo` of a line is its place in the list, from 1. */
  lines: readonly IJournalEntryLineInput[];
};

/**
 * An entry and what the catalogues say about it today. The caller reads the facts through
 * `LedgerCatalogService`, under its locks when posting; nothing is read here.
 */
export interface IJournalIssueCheck {
  /** The entry as it is saved: its lines have gone through `normalizeLine`. */
  entry: TIssueEntry;
  origin: EJournalEntryOrigin;
  /** A reversal whose lines are the ones the system copied: they are not checked. */
  isReversal: boolean;
  period: TPeriodLookup;
  /** `companies.firstPeriodStart`, quoted by `PERIOD_BEFORE_FIRST`. */
  firstPeriodStart: string | null;
  /** By id. An account the company does not see is absent. */
  accounts: ReadonlyMap<string, IPostingAccount>;
  references: ILineReferences;
  /** The type the entry names; `null` when it names none, or one that is not found. */
  voucherType: IPostingVoucherType | null;
  /** Whether the currency of the entry is in the catalogue and in use. */
  isCurrencyActive: boolean;
  /**
   * What the entry pointed to before: when it is saved again, amended or posted. Left out for a new
   * one. It decides what a value gone out of use since means (UC 4.2, 4e; UC 4.4, 6j).
   */
  saved?: ISavedReferences;
}

/** UC 4.4 steps 3 to 6 in the order of the use case, then what refuses an amendment. */
const CODE_ORDER: readonly string[] = [
  ...Object.values(EJournalIssueCode),
  ...Object.values(EJournalBlockerCode),
];

const compareText = (a: string, b: string): number => {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
};

/**
 * The order every list of issues is answered in: those of the entry, then line by line, then by
 * code, then by field. The caller adds what only the database knows (a number already taken, a
 * closed sequence) and sorts the whole list with this.
 */
export const sortJournalIssues = <TIssue extends Pick<IJournalIssue, 'code' | 'lineNo' | 'field'>>(
  issues: readonly TIssue[],
): TIssue[] =>
  [...issues].sort(
    (a, b) =>
      (a.lineNo ?? 0) - (b.lineNo ?? 0) ||
      CODE_ORDER.indexOf(a.code) - CODE_ORDER.indexOf(b.code) ||
      compareText(a.field ?? '', b.field ?? ''),
  );

type TAccounts = IJournalIssueCheck['accounts'];

const toContraLine = (
  accounts: TAccounts,
  line: IJournalEntryLineInput,
  lineNo: number,
): IContraLine => ({
  lineNo,
  pairNo: line.pairNo,
  debit: line.debit,
  credit: line.credit,
  // An account the company does not see has no code, and is no account to revalue against.
  accountCode: accounts.get(line.accountId)?.code ?? '',
});

/**
 * The accounts a line is posted against, read the way the ledger shows them (QT-16). Only a
 * foreign-currency entry asks (QT-15 h). An account without a code is no account to count.
 */
const composeContraCodes = (
  { entry, accounts }: IJournalIssueCheck,
  line: IJournalEntryLineInput,
  lineNo: number,
  contraLines: readonly IContraLine[],
): string[] =>
  entry.currencyCode === ACCOUNTING_CURRENCY
    ? []
    : composeContraAccountText(toContraLine(accounts, line, lineNo), contraLines)
        .split(', ')
        .filter((code) => code !== '');

const findIssuesOfLine = (
  check: IJournalIssueCheck,
  line: IJournalEntryLineInput,
  lineNo: number,
  contraLines: readonly IContraLine[],
): IJournalIssue[] => {
  const { entry, origin, accounts, references, saved } = check;
  const account = accounts.get(line.accountId);
  const side = sideOfLine(line);
  // Typed as a pair, the form finds the half to point at by the pair and the side.
  const place = {
    lineNo,
    ...(line.pairNo === null ? {} : { pairNo: line.pairNo, ...(side === null ? {} : { side }) }),
  };
  const lineIssues = findLineIssues({
    line,
    account,
    references,
    documentDate: entry.documentDate,
    // QT-68: a payroll import is not made by hand.
    isManualBlockApplied: origin === EJournalEntryOrigin.Manual,
    savedLine: line.id === undefined ? undefined : saved?.lines.get(line.id),
    isDraft: saved?.isDraft ?? true,
  });
  // Without its account nothing says what the line owes the currency; the account is refused.
  const currencyIssues =
    account === undefined
      ? []
      : findCurrencyIssues({
          entryCurrency: entry.currencyCode,
          account,
          contraAccountCodes: composeContraCodes(check, line, lineNo, contraLines),
          line,
        });
  // UC 4.2, 5a: "Hiện câu này thay cho câu của 9e".
  const isDongMissing = currencyIssues.some(
    ({ code }) => code === EJournalIssueCode.LineDongMissing,
  );
  return [
    ...lineIssues.filter(
      ({ code }) => !(isDongMissing && code === EJournalIssueCode.LineAmountInvalid),
    ),
    ...currencyIssues,
  ].map((issue) => ({ ...place, ...issue }));
};

const collectIssues = (check: IJournalIssueCheck): IJournalIssue[] => {
  const { entry, accounts, isReversal } = check;
  if (isReversal) {
    // The lines of the original turned around, whatever went out of use or was blocked since: the
    // catalogues are not asked again (UC 4.5, reversal step 2).
    return findEntryIssues(check);
  }
  const contraLines = entry.lines.map((line, index) => toContraLine(accounts, line, index + 1));
  return [
    ...findEntryIssues(check),
    ...entry.lines.flatMap((line, index) => findIssuesOfLine(check, line, index + 1, contraLines)),
  ];
};

/**
 * What stops or warns when a draft is saved (UC 4.2 step 9, data-design 5.1). An issue of severity
 * `ERROR` refuses the save. One of severity `WARNING` is saved with the draft: it is what posting
 * will refuse, so the form can say it early.
 */
export const findDraftIssues = (check: IJournalIssueCheck): IJournalIssue[] =>
  sortJournalIssues(collectIssues(check));

/**
 * Everything that stops a posting, collected in one pass (UC 4.4 steps 3 to 6): the checks of a
 * draft, with what a draft may still lack now refused too. The checks on the document number that
 * need the database are added by the caller.
 */
export const findPostingIssues = (check: IJournalIssueCheck): IJournalIssue[] =>
  sortJournalIssues(
    collectIssues(check).map((issue) => ({ ...issue, severity: EJournalIssueSeverity.Error })),
  );
