/** `findDraftIssues`, `findPostingIssues`: what the catalogues and the origin of an entry change. */
import {
  EAccountPostingBlock,
  EExchangeRateType,
  EJournalEntryOrigin,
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

const { Error: ERROR } = EJournalIssueSeverity;
const C = EJournalIssueCode;

describe('a partner stopped since (FIN-03 QT-11)', () => {
  const stopped = line({ ...EXPENSE_LINE, partnerId: 'partner-stopped' });
  const kept = {
    ...withLines(stopped, CASH_LINE),
    saved: { isDraft: true, currencyCode: 'VND', lines: new Map([['line-1', stopped]]) },
  };

  it('is saved and posted on the draft that had it', () => {
    expect(findDraftIssues(issueCheck(kept))).toEqual([]);
    expect(findPostingIssues(issueCheck(kept))).toEqual([]);
  });

  it('refuses the save when it is picked now', () => {
    expect(findDraftIssues(issueCheck(withLines(stopped, CASH_LINE)))).toEqual([
      {
        lineNo: 1,
        code: C.LineReferenceInactive,
        severity: ERROR,
        field: 'partnerId',
        params: { reference: 'KH002' },
      },
    ]);
  });
});

describe('what went out of use since the entry was saved (UC 4.2, 4a, 4e; UC 4.4, 6j)', () => {
  const { voucherType } = issueCheck();
  const facts: Partial<IJournalIssueCheck> = {
    accounts: new Map(ACCOUNTS).set(
      'acc-6427',
      account('6427', {
        block: EAccountPostingBlock.NotLeaf,
        substituteCode: '64271',
        requiresExpenseItem: true,
      }),
    ),
    voucherType: voucherType === null ? null : { ...voucherType, isActive: false },
    isCurrencyActive: false,
  };
  const saved = {
    currencyCode: 'VND',
    lines: new Map([['line-1', EXPENSE_LINE] as const, ['line-2', CASH_LINE] as const]),
  };

  it('refuses the save and the posting of a draft that still names it', () => {
    const check = issueCheck({ ...facts, saved: { ...saved, isDraft: true } });
    const refused: IJournalIssue[] = [
      {
        code: C.EntryReferenceInactive,
        severity: ERROR,
        field: 'currencyCode',
        params: { reference: 'VND' },
      },
      {
        code: C.EntryReferenceInactive,
        severity: ERROR,
        field: 'documentTypeId',
        params: { reference: 'PKT' },
      },
      {
        lineNo: 1,
        code: C.LineAccountNotPostable,
        severity: ERROR,
        field: 'accountId',
        params: {
          accountCode: '6427',
          reason: EAccountPostingBlock.NotLeaf,
          substituteCode: '64271',
        },
      },
    ];

    expect(findDraftIssues(check)).toEqual(refused);
    expect(findPostingIssues(check)).toEqual(refused);
  });

  it('keeps it on an entry in the books that leaves it as it was', () => {
    const check = issueCheck({ ...facts, saved: { ...saved, isDraft: false } });

    expect(findDraftIssues(check)).toEqual([]);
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
    expect(findPostingIssues(issueCheck({ ...facts, isReversal: true }))).toEqual([]);
  });

  it('refuses any other entry for the same', () => {
    const issues = findPostingIssues(issueCheck(facts));

    expect(issues.map(({ code, lineNo }) => [code, lineNo])).toEqual([
      [C.EntryReferenceInactive, undefined],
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
        fiscalYear: {
          id: 'year-2026',
          year: 2026,
          endDate: '2026-12-31',
          isOpen: true,
          statementsIssuedOn: null,
        },
      },
      issue: null,
    };

    expect(findPostingIssues(issueCheck({ ...facts, isReversal: true, period }))).toEqual([
      {
        code: C.PeriodNotOpen,
        severity: ERROR,
        field: 'postingDate',
        params: { period: '2026-07' },
      },
    ]);
  });
});

describe('a line of a foreign cash account in an entry in dong (UC 4.2, 5d)', () => {
  const inDong = withLines(
    line({ accountId: 'acc-1122', debit: 500_000, fundSourceId: 'fund-usd' }),
    CASH_LINE,
  );

  it('refuses the draft, and the posting of one saved before', () => {
    const refused: IJournalIssue = {
      lineNo: 1,
      code: C.LineForeignCashInDong,
      severity: ERROR,
      field: 'accountId',
      params: { accountCode: '1122' },
    };

    expect(findDraftIssues(issueCheck(inDong))).toEqual([refused]);
    expect(findPostingIssues(issueCheck(inDong))).toEqual([refused]);
  });

  it('lets a reversal of one already in the books through', () => {
    expect(findPostingIssues(issueCheck({ ...inDong, isReversal: true }))).toEqual([]);
  });
});

describe('a revaluation of a foreign-currency balance (QT-15 h, UC 4.2, 5b)', () => {
  type TLines = TIssueEntry['lines'];
  const dollars = (side: { debit?: number; credit?: number }, foreignAmount: string | null) =>
    line({ accountId: 'acc-1122', ...side, foreignAmount, fundSourceId: 'fund-usd' });
  const inDollars = (...lines: TLines): Partial<IJournalIssueCheck> => ({
    entry: { ...CLEAN_ENTRY, currencyCode: 'USD', lines },
  });
  const missing = (lineNo: number) => [
    [lineNo, EJournalLineDimension.ForeignAmount],
    [lineNo, EJournalLineDimension.RateType],
  ];
  const lackedBy = (...lines: TLines) =>
    findPostingIssues(issueCheck(inDollars(...lines))).map(({ lineNo, params }) => [
      lineNo,
      params?.dimension,
    ]);

  it.each([
    [
      'a gain, Nợ 1122 / Có 515',
      [dollars({ debit: 1_200_000 }, '0'), line({ accountId: 'acc-515', credit: 1_200_000 })],
    ],
    [
      'the odd dong of a source without dollars, Nợ 635 / Có 1122',
      [line({ accountId: 'acc-635', debit: 12_000 }), dollars({ credit: 12_000 }, null)],
    ],
  ])('posts %s, with no foreign amount and no kind of rate', (_case, lines) => {
    expect(findPostingIssues(issueCheck(inDollars(...lines)))).toEqual([]);
  });

  it('marks the lines without a foreign amount once a line is on another account', () => {
    expect(
      lackedBy(
        dollars({ debit: 1_200_000 }, '0'),
        line({ accountId: 'acc-515', credit: 200_000 }),
        line({ accountId: 'acc-5111', credit: 1_000_000 }),
      ),
    ).toEqual(missing(1));
  });

  it('marks them once a line moves dollars', () => {
    expect(
      lackedBy(
        dollars({ debit: 200_000 }, '0'),
        { ...dollars({ debit: 1_000_000 }, '40'), rateType: EExchangeRateType.Actual },
        line({ accountId: 'acc-515', credit: 1_200_000 }),
      ),
    ).toEqual(missing(1));
  });

  it('marks them against 4131, which no longer takes the difference', () => {
    expect(
      lackedBy(
        dollars({ debit: 1_200_000 }, '0'),
        line({ accountId: 'acc-4131', credit: 1_200_000 }),
      ),
    ).toEqual(missing(1));
  });

  it('marks no line of an entry without an account kept in the currency', () => {
    expect(
      lackedBy(
        line({ accountId: 'acc-5111', debit: 1_200_000 }),
        line({ accountId: 'acc-515', credit: 1_200_000 }),
      ),
    ).toEqual([]);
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
      params: {
        accountCode: null,
        reason: EAccountPostingBlock.Inactive,
        substituteCode: null,
      },
    },
  ]);
});
