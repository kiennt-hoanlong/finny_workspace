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
      // Paying a supplier at a book rate typed over the one suggested, with no reason.
      line({
        accountId: 'acc-331',
        debit: 2_540_000,
        partnerId: 'partner-stopped',
        dueDate: '2026-07-01',
        foreignAmount: '100.00',
        lineExchangeRate: '25400',
        rateType: EExchangeRateType.Book,
        suggestedBookRate: '25000',
      }),
      // No rate, no fund source, and a kind of rate a bank account in dollars cannot take.
      line({
        accountId: 'acc-1122',
        credit: 2_000_000,
        foreignAmount: '80.00',
        rateType: EExchangeRateType.Advance,
      }),
      // No kind of rate, and one dong too many.
      line({ accountId: 'acc-515', credit: 540_001 }),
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
    { lineNo: 1, code: C.BookRateReasonRequired, severity: ERROR, field: 'rateOverrideReason' },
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
      severity: ERROR,
      field: 'lineExchangeRate',
      params: { dimension: EJournalLineDimension.LineRate, accountCode: '1122' },
    },
    {
      lineNo: 2,
      code: C.LineRateTypeWrongSide,
      severity: ERROR,
      field: 'rateType',
      params: { rateType: EExchangeRateType.Advance },
    },
    {
      lineNo: 3,
      code: C.LineDimensionRequired,
      severity: severityOfWarnings,
      field: 'rateType',
      params: { dimension: EJournalLineDimension.RateType, accountCode: '515' },
    },
  ];

  it('refuses the draft, and says what posting will refuse too', () => {
    expect(findDraftIssues(issueCheck({ entry }))).toEqual(expected(WARNING));
  });

  it('refuses the posting for every one of them', () => {
    expect(findPostingIssues(issueCheck({ entry }))).toEqual(expected(ERROR));
  });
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
