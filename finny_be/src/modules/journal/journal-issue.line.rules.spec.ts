import {
  EAccountPostingBlock,
  EEntrySide,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
  EManualEntryControl,
  IJournalEntryLineInput,
  JOURNAL_AMOUNT_MAX,
} from '@finny/shared';
import { BalanceNature } from '@prisma/client';
import {
  findLineIssues,
  ILineIssueCheck,
  isLineAmountValid,
  sideOfLine,
} from './journal-issue.line.rules';
import { TLineIssue } from './journal-issue.reference.rules';
import { composeDimensionIssue } from './journal-issue.requirement.rules';
import type { ILineReferences, IPostingAccount } from './ledger-catalog.service';

const { Error: ERROR } = EJournalIssueSeverity;

const ACCOUNT: IPostingAccount = {
  id: 'account',
  code: '6427',
  name: 'Chi phí dịch vụ mua ngoài',
  parentIds: [],
  block: null,
  substituteCode: null,
  manualControl: EManualEntryControl.Free,
  balanceNature: BalanceNature.DEBIT,
  tracksPartner: false,
  tracksForeignCurrency: false,
  requiresEmployee: false,
  requiresDepartment: false,
  requiresProject: false,
  requiresExpenseItem: false,
  requiresCashSource: false,
  isForeignMonetaryItem: false,
};

const LINE: IJournalEntryLineInput = {
  pairNo: null,
  accountId: 'account',
  debit: 500_000,
  credit: 0,
  description: null,
  partnerId: null,
  employeeId: null,
  departmentId: null,
  expenseItemId: null,
  projectId: null,
  projectItemId: null,
  fundSourceId: null,
  dueDate: null,
  foreignAmount: null,
  rateType: null,
};

/** The line points to nothing: what it points to is the business of `findReferenceIssues`. */
const REFERENCES: ILineReferences = {
  partners: new Map(),
  employees: new Map(),
  departments: new Map(),
  expenseItems: new Map(),
  projects: new Map(),
  projectSubItems: new Map(),
  cashSources: new Map(),
};

interface ICase {
  line?: Partial<IJournalEntryLineInput>;
  account?: Partial<IPostingAccount> | null;
  check?: Partial<
    Pick<ILineIssueCheck, 'documentDate' | 'isManualBlockApplied' | 'savedLine' | 'isDraft'>
  >;
}

const find = ({ line, account, check }: ICase = {}): TLineIssue[] =>
  findLineIssues({
    line: { ...LINE, ...line },
    account: account === null ? undefined : { ...ACCOUNT, ...account },
    references: REFERENCES,
    documentDate: '2026-07-10',
    isManualBlockApplied: true,
    savedLine: undefined,
    isDraft: true,
    ...check,
  });

it('finds nothing wrong with a line its account asks nothing of', () => {
  expect(find()).toEqual([]);
});

describe('the amount of a line (QT-04, QT-05, UC 4.2 exception 9e)', () => {
  it.each([
    ['both sides', 100, 100],
    ['no side', 0, 0],
    ['a negative amount', -100, 0],
    ['a part of a dong', 100.5, 0],
  ])('refuses %s', (_, debit, credit) => {
    expect(find({ line: { debit, credit } })).toEqual([
      { code: EJournalIssueCode.LineAmountInvalid, severity: ERROR },
    ]);
  });

  it('takes one dong on one side', () => {
    expect(find({ line: { debit: 0, credit: 1 } })).toEqual([]);
    expect(isLineAmountValid({ debit: 1, credit: 0 })).toBe(true);
  });

  it('takes 15 digits on either side (BA-Q-090)', () => {
    expect(find({ line: { debit: JOURNAL_AMOUNT_MAX, credit: 0 } })).toEqual([]);
    expect(find({ line: { debit: 0, credit: 999_999_999_999_999 } })).toEqual([]);
  });

  it.each([
    ['debit', { debit: 1_000_000_000_000_000, credit: 0 }],
    ['credit', { debit: 0, credit: 1_000_000_000_000_000 }],
    // Past what a number holds to the dong: still one number too long, not an amount of no side.
    ['debit', { debit: 1e21, credit: 0 }],
  ])('refuses a sixteenth digit at the %s, and says nothing else of the amount', (field, line) => {
    expect(find({ line })).toEqual([
      {
        code: EJournalIssueCode.LineAmountTooLong,
        severity: ERROR,
        field,
        params: { maxDigits: 15 },
      },
    ]);
  });

  it('takes 15 digits before the decimals of a foreign amount, and refuses a sixteenth', () => {
    expect(find({ line: { foreignAmount: '999999999999999.99' } })).toEqual([]);
    expect(find({ line: { foreignAmount: '1000000000000000' } })).toEqual([
      {
        code: EJournalIssueCode.LineForeignAmountTooLong,
        severity: ERROR,
        field: 'foreignAmount',
        params: { maxDigits: 15 },
      },
    ]);
  });

  it('tells the side of a line, when its amounts say', () => {
    expect(sideOfLine({ debit: 5, credit: 0 })).toBe(EEntrySide.Debit);
    expect(sideOfLine({ debit: 0, credit: 5 })).toBe(EEntrySide.Credit);
    expect(sideOfLine({ debit: 5, credit: 5 })).toBeNull();
    expect(sideOfLine({ debit: 0, credit: 0 })).toBeNull();
  });
});

describe('the account of a line (QT-14b, UC 4.2 exception 4a)', () => {
  const refused = (
    accountCode: string | null,
    reason: EAccountPostingBlock,
    substituteCode: string | null = null,
  ): TLineIssue => ({
    code: EJournalIssueCode.LineAccountNotPostable,
    severity: ERROR,
    field: 'accountId',
    params: { accountCode, reason, substituteCode },
  });

  it.each(Object.values(EAccountPostingBlock))('refuses an account that is %s', (block) => {
    expect(find({ account: { block } })).toEqual([refused('6427', block)]);
  });

  it('refuses an account the company does not see, and asks nothing more of the line', () => {
    expect(find({ account: null })).toEqual([refused(null, EAccountPostingBlock.Inactive)]);
  });

  it('names the account to choose instead (MSG-CHUNG-54)', () => {
    const account = { block: EAccountPostingBlock.NotLeaf, substituteCode: '64271' };

    expect(find({ account })).toEqual([refused('6427', EAccountPostingBlock.NotLeaf, '64271')]);
  });

  it('asks a draft to choose again once its account stopped', () => {
    const issues = find({
      account: { block: EAccountPostingBlock.Inactive },
      check: { savedLine: LINE },
    });

    expect(issues).toEqual([refused('6427', EAccountPostingBlock.Inactive)]);
  });

  it('asks a posted entry only of a line whose account changed (UC 4.5, 4a)', () => {
    const account = { block: EAccountPostingBlock.Inactive };
    const amended = (accountId: string) =>
      find({ account, check: { savedLine: { ...LINE, accountId }, isDraft: false } });

    expect(amended('account')).toEqual([]);
    expect(amended('account-before')).toEqual([refused('6427', EAccountPostingBlock.Inactive)]);
  });
});

describe('the level "Chặn" of an account (QT-68, UC 4.2 exception 4d)', () => {
  const blocked = { manualControl: EManualEntryControl.Blocked };
  const issue: TLineIssue = {
    code: EJournalIssueCode.LineAccountManualBlocked,
    severity: ERROR,
    field: 'accountId',
    params: { accountCode: '6427' },
  };

  it('refuses a line made by hand', () => {
    expect(find({ account: blocked })).toEqual([issue]);
  });

  it('lets a sensitive account through', () => {
    expect(find({ account: { manualControl: EManualEntryControl.Sensitive } })).toEqual([]);
  });

  it('lets through an entry the level does not hold for', () => {
    expect(find({ account: blocked, check: { isManualBlockApplied: false } })).toEqual([]);
  });

  it('refuses a draft that was on the account before it was blocked, not a posted entry', () => {
    const check = { savedLine: LINE };

    expect(find({ account: blocked, check })).toEqual([issue]);
    expect(find({ account: blocked, check: { ...check, isDraft: false } })).toEqual([]);
  });
});

describe('what the account asks of the line (QT-12 to QT-14a)', () => {
  it('asks it of a line whose account is seen', () => {
    expect(find({ account: { requiresDepartment: true } })).toEqual([
      composeDimensionIssue(EJournalLineDimension.Department, 'departmentId', '6427'),
    ]);
  });

  it('says a fund source that is not found is out of use, not missing', () => {
    const issues = find({
      account: { requiresCashSource: true },
      line: { fundSourceId: 'fund-unknown' },
    });

    expect(issues.map(({ code }) => code)).toEqual([EJournalIssueCode.LineReferenceInactive]);
  });
});

describe('the due date of a line (UC 4.2 exception 9j)', () => {
  it('refuses one before the document date', () => {
    expect(find({ line: { dueDate: '2026-07-09' } })).toEqual([
      {
        code: EJournalIssueCode.LineDueDateBeforeDocumentDate,
        severity: ERROR,
        field: 'dueDate',
      },
    ]);
  });

  it('takes the document date itself', () => {
    expect(find({ line: { dueDate: '2026-07-10' } })).toEqual([]);
  });

  it('compares with nothing while the draft has no document date', () => {
    expect(find({ line: { dueDate: '2026-07-09' }, check: { documentDate: null } })).toEqual([]);
  });
});
