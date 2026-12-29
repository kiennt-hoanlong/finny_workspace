/** `findDraftIssues`, `findPostingIssues`: what the catalogues and the origin of an entry change. */
import {
  EAccountPostingBlock,
  EExchangeRateType,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
  EManualEntryControl,
  IJournalIssue,
} from '@finny/shared';
import {
  account,
  ACCOUNTS,
  CASH_LINE,
  CLEAN_ENTRY,
  EXPENSE_LINE,
  issueCheck,
  line,
  withLines,
} from '../../testing/journal-issue.fixtures';
import {
  findDraftIssues,
  findPostingIssues,
  IJournalIssueCheck,
  TIssueEntry,
} from './journal-issue.rules';

const { Error: ERROR, Warning: WARNING } = EJournalIssueSeverity;
const C = EJournalIssueCode;

describe('a value a saved draft keeps (data-design 5.1, M-08)', () => {
  const stopped = line({ ...EXPENSE_LINE, partnerId: 'partner-stopped' });
  const issue = (severity: EJournalIssueSeverity): IJournalIssue => ({
    lineNo: 1,
    code: C.LineReferenceInactive,
    severity,
    field: 'partnerId',
    params: { reference: 'KH002' },
  });
  const savedLines = new Map([['line-1', stopped]]);

  it('is saved again with a warning', () => {
    expect(findDraftIssues(issueCheck({ ...withLines(stopped, CASH_LINE), savedLines }))).toEqual([
      issue(WARNING),
    ]);
  });

  it('refuses the save when it is picked now', () => {
    expect(findDraftIssues(issueCheck(withLines(stopped, CASH_LINE)))).toEqual([issue(ERROR)]);
  });

  it('refuses the posting', () => {
    expect(findPostingIssues(issueCheck({ ...withLines(stopped, CASH_LINE), savedLines }))).toEqual(
      [issue(ERROR)],
    );
  });
});

describe('the level "Chặn" of an account, by where the entry comes from (QT-68)', () => {
  const accounts = new Map(ACCOUNTS).set(
    'acc-6427',
    account('6427', { requiresExpenseItem: true, manualControl: EManualEntryControl.Blocked }),
  );
  const blocked: IJournalIssue = {
    lineNo: 1,
    code: C.LineAccountManualBlocked,
    severity: ERROR,
    field: 'accountId',
    params: { accountCode: '6427' },
  };

  it('refuses an entry made by hand', () => {
    expect(findDraftIssues(issueCheck({ accounts }))).toEqual([blocked]);
  });

  it('lets a payroll import through', () => {
    expect(
      findPostingIssues(issueCheck({ accounts, origin: EJournalEntryOrigin.PayrollImport })),
    ).toEqual([]);
  });
});

describe('a reversal: the lines of its original, turned around (UC 4.5, reversal step 2)', () => {
  const reversalOf = { status: EJournalEntryStatus.Posted, entryNumber: 'BT-2026-00001' };
  const { voucherType } = issueCheck();
  const facts: Partial<IJournalIssueCheck> = {
    ...withLines(
      // Due before the reversal is dated, as most of what is reversed later is.
      { ...EXPENSE_LINE, partnerId: 'partner-stopped', dueDate: '2026-07-10' },
      CASH_LINE,
    ),
    accounts: new Map(ACCOUNTS)
      .set(
        'acc-6427',
        account('6427', { block: EAccountPostingBlock.Inactive, requiresDepartment: true }),
      )
      .set(
        'acc-1111',
        account('1111', { requiresCashSource: true, manualControl: EManualEntryControl.Blocked }),
      ),
    voucherType: voucherType === null ? null : { ...voucherType, isActive: false },
  };

  it('is posted whatever went out of use, was blocked or is asked for since', () => {
    expect(findPostingIssues(issueCheck({ ...facts, reversalOf }))).toEqual([]);
  });

  it('refuses any other entry for the same', () => {
    const issues = findPostingIssues(issueCheck(facts));

    expect(issues.map(({ code, lineNo }) => [code, lineNo])).toEqual([
      [C.DocumentInfoMissing, undefined],
      [C.LineAccountNotPostable, 1],
      [C.LineDimensionRequired, 1],
      [C.LineReferenceInactive, 1],
      [C.LineDueDateBeforeDocumentDate, 1],
      [C.LineAccountManualBlocked, 2],
    ]);
  });

  it('still goes to an open period only', () => {
    const period: IJournalIssueCheck['period'] = {
      period: {
        id: 'period-7',
        startDate: '2026-07-01',
        endDate: '2026-07-31',
        isOpen: false,
        fiscalYear: { id: 'year-2026', year: 2026, isOpen: true, statementsIssuedOn: null },
      },
      issue: null,
    };

    expect(findPostingIssues(issueCheck({ ...facts, reversalOf, period }))).toEqual([
      {
        code: C.PeriodNotOpen,
        severity: ERROR,
        field: 'postingDate',
        params: { period: '2026-07' },
      },
    ]);
  });
});

describe('a year-end revaluation (QT-15 h, UC 4.2 acceptance 3)', () => {
  const revaluation = (contraAccountId: string): Partial<IJournalIssueCheck> => ({
    entry: {
      ...CLEAN_ENTRY,
      currencyCode: 'USD',
      lines: [
        line({
          accountId: 'acc-1122',
          debit: 1_200_000,
          foreignAmount: '0',
          fundSourceId: 'fund-usd',
        }),
        line({ accountId: contraAccountId, credit: 1_200_000 }),
      ],
    },
  });

  it('posts Nợ 1122 / Có 4131 with a foreign amount of 0 and no rate', () => {
    expect(findPostingIssues(issueCheck(revaluation('acc-4131')))).toEqual([]);
  });

  it('reads the same 0 against 515 as an amount left out', () => {
    const issues = findDraftIssues(issueCheck(revaluation('acc-515')));

    expect(issues.map(({ lineNo, params }) => [lineNo, params?.dimension])).toEqual([
      [1, EJournalLineDimension.ForeignAmount],
      [1, EJournalLineDimension.LineRate],
      [1, EJournalLineDimension.RateType],
      [2, EJournalLineDimension.RateType],
    ]);
  });
});

it('asks nothing of the currency of a line whose account the company does not see', () => {
  const entry: TIssueEntry = {
    ...CLEAN_ENTRY,
    currencyCode: 'USD',
    lines: [
      line({
        accountId: 'acc-6427',
        debit: 1,
        expenseItemId: 'item',
        rateType: EExchangeRateType.Actual,
      }),
      line({ accountId: 'acc-unknown', credit: 1 }),
    ],
  };

  expect(findDraftIssues(issueCheck({ entry }))).toEqual([
    {
      lineNo: 2,
      code: C.LineAccountNotPostable,
      severity: ERROR,
      field: 'accountId',
      params: { accountCode: null, reason: EAccountPostingBlock.Inactive },
    },
  ]);
});
