import {
  EDocumentNumberSource,
  EEntrySide,
  EExchangeRateType,
  EJournalBlockerCode,
  EJournalEntryInputMode,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
  IJournalIssue,
} from '@finny/shared';
import {
  CASH_LINE,
  CLEAN_ENTRY,
  EXPENSE_LINE,
  issueCheck,
  line,
} from '../../testing/journal-issue.fixtures';
import {
  findDraftIssues,
  findPostingIssues,
  sortJournalIssues,
  TIssueEntry,
} from './journal-issue.rules';

const { Error: ERROR, Warning: WARNING } = EJournalIssueSeverity;
const C = EJournalIssueCode;

describe('a clean two-line entry in dong', () => {
  it('is saved without a word', () => {
    expect(findDraftIssues(issueCheck())).toEqual([]);
  });

  it('is posted without a word', () => {
    expect(findPostingIssues(issueCheck())).toEqual([]);
  });
});

describe('a foreign-currency entry with several issues at once (UC 4.4: all in one pass)', () => {
  const entry: TIssueEntry = {
    ...CLEAN_ENTRY,
    currencyCode: 'USD',
    documentNumberSource: EDocumentNumberSource.Manual,
    documentNumber: null,
    lines: [
      line({
        accountId: 'acc-331',
        debit: 2_540_000,
        partnerId: 'partner-stopped',
        dueDate: '2026-07-01',
        foreignAmount: '100.00',
        rateType: EExchangeRateType.Book,
      }),
      // No fund source, no kind of rate, and one dong too many.
      line({ accountId: 'acc-1122', credit: 2_000_001, foreignAmount: '80.00' }),
      // Dollars without their dong: nothing says at what rate.
      line({
        accountId: 'acc-331',
        partnerId: 'partner',
        foreignAmount: '20.00',
        rateType: EExchangeRateType.Actual,
      }),
      line({ accountId: 'acc-515', credit: 540_000 }),
    ],
  };
  const expected = (severityOfWarnings: EJournalIssueSeverity): IJournalIssue[] => [
    { code: C.EntryUnbalanced, severity: ERROR, params: { difference: 1 } },
    {
      code: C.DocumentInfoMissing,
      severity: severityOfWarnings,
      params: { missing: ['documentNumber'] },
    },
    {
      lineNo: 1,
      code: C.LineReferenceInactive,
      severity: ERROR,
      field: 'partnerId',
      params: { reference: 'KH002' },
    },
    { lineNo: 1, code: C.LineDueDateBeforeDocumentDate, severity: ERROR, field: 'dueDate' },
    {
      lineNo: 2,
      code: C.LineFundSourceRequired,
      severity: severityOfWarnings,
      field: 'fundSourceId',
      params: { accountCode: '1122' },
    },
    {
      lineNo: 2,
      code: C.LineDimensionRequired,
      severity: severityOfWarnings,
      field: 'rateType',
      params: { dimension: EJournalLineDimension.RateType, accountCode: '1122' },
    },
    // In place of `LINE_AMOUNT_INVALID` (UC 4.2, 5a).
    {
      lineNo: 3,
      code: C.LineDongMissing,
      severity: ERROR,
      params: { accountCode: '331', foreignAmount: '20.00', currencyCode: 'USD' },
    },
  ];

  it('refuses the draft, and says what posting will refuse too', () => {
    expect(findDraftIssues(issueCheck({ entry }))).toEqual(expected(WARNING));
  });

  it('refuses the posting for every one of them', () => {
    expect(findPostingIssues(issueCheck({ entry }))).toEqual(expected(ERROR));
  });
});

it('still refuses a foreign line with both sides filled as a wrong amount (UC 4.2, 9e)', () => {
  const both = line({
    accountId: 'acc-1122',
    debit: 500_000,
    credit: 500_000,
    fundSourceId: 'fund-usd',
    foreignAmount: '20.00',
    rateType: EExchangeRateType.Actual,
  });
  const entry: TIssueEntry = { ...CLEAN_ENTRY, currencyCode: 'USD', lines: [both, both] };

  expect(findDraftIssues(issueCheck({ entry })).map(({ code }) => code)).toEqual([
    C.LineAmountInvalid,
    C.LineAmountInvalid,
  ]);
});

it('places an issue of a pair at its half (UC 4.2 step 4)', () => {
  const entry: TIssueEntry = {
    ...CLEAN_ENTRY,
    inputMode: EJournalEntryInputMode.Pair,
    lines: [
      line({ ...EXPENSE_LINE, pairNo: 1 }),
      line({ ...CASH_LINE, pairNo: 1, fundSourceId: null }),
    ],
  };

  expect(findDraftIssues(issueCheck({ entry }))).toEqual([
    {
      lineNo: 2,
      pairNo: 1,
      side: EEntrySide.Credit,
      code: C.LineFundSourceRequired,
      severity: WARNING,
      field: 'fundSourceId',
      params: { accountCode: '1111' },
    },
  ]);
});

it('sorts what the caller adds among the rest: entry first, then by line, then by code', () => {
  const issue = (code: IJournalIssue['code'], lineNo?: number): IJournalIssue => ({
    code,
    severity: ERROR,
    ...(lineNo === undefined ? {} : { lineNo }),
  });

  const sorted = sortJournalIssues([
    issue(C.LineAmountInvalid, 2),
    issue(EJournalBlockerCode.PeriodLocked),
    issue(C.LineAccountNotPostable, 1),
    issue(C.DocumentNumberDuplicate),
    issue(C.DocumentInfoMissing),
    issue(C.PeriodNotOpen),
  ]);

  expect(sorted.map(({ code }) => code)).toEqual([
    C.PeriodNotOpen,
    C.DocumentInfoMissing,
    C.DocumentNumberDuplicate,
    EJournalBlockerCode.PeriodLocked,
    C.LineAccountNotPostable,
    C.LineAmountInvalid,
  ]);
});
