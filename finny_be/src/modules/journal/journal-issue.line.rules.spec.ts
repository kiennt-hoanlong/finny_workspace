import {
  EAccountPostingBlock,
  EEntrySide,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
  EManualEntryControl,
  IJournalEntryLineInput,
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

const { Error: ERROR, Warning: WARNING } = EJournalIssueSeverity;

const ACCOUNT: IPostingAccount = {
  id: 'account',
  code: '6427',
  name: 'Chi phí dịch vụ mua ngoài',
  block: null,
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
  dueDateSource: null,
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
  lineExchangeRate: null,
  rateType: null,
  rateOverrideReason: null,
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
  check?: Partial<Omit<ILineIssueCheck, 'line' | 'account' | 'references'>>;
}

const find = ({ line, account, check }: ICase = {}): TLineIssue[] =>
  findLineIssues({
    line: { ...LINE, ...line },
    account: account === null ? undefined : { ...ACCOUNT, ...account },
    references: REFERENCES,
    documentDate: '2026-07-10',
    isManualBlockApplied: true,
    isReversal: false,
    savedLine: undefined,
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
    severity: EJournalIssueSeverity = ERROR,
  ): TLineIssue => ({
    code: EJournalIssueCode.LineAccountNotPostable,
    severity,
    field: 'accountId',
    params: { accountCode, reason },
  });

  it.each(Object.values(EAccountPostingBlock))('refuses an account that is %s', (block) => {
    expect(find({ account: { block } })).toEqual([refused('6427', block)]);
  });

  it('refuses an account the company does not see, and asks nothing more of the line', () => {
    expect(find({ account: null })).toEqual([refused(null, EAccountPostingBlock.Inactive)]);
  });

  it('saves a draft whose line keeps an account that stopped since (data-design 5.1)', () => {
    const issues = find({
      account: { block: EAccountPostingBlock.Inactive },
      check: { savedLine: { ...LINE } },
    });

    expect(issues).toEqual([refused('6427', EAccountPostingBlock.Inactive, WARNING)]);
  });

  it('refuses a stopped account picked in place of another', () => {
    const issues = find({
      account: { block: EAccountPostingBlock.Inactive },
      check: { savedLine: { ...LINE, accountId: 'account-before' } },
    });

    expect(issues).toEqual([refused('6427', EAccountPostingBlock.Inactive)]);
  });
});

describe('the level "Chặn" of an account (QT-68, UC 4.2 exception 4d)', () => {
  const blocked = { manualControl: EManualEntryControl.Blocked };
  const issue = (severity: EJournalIssueSeverity): TLineIssue => ({
    code: EJournalIssueCode.LineAccountManualBlocked,
    severity,
    field: 'accountId',
    params: { accountCode: '6427' },
  });

  it('refuses a line made by hand', () => {
    expect(find({ account: blocked })).toEqual([issue(ERROR)]);
  });

  it('lets a sensitive account through', () => {
    expect(find({ account: { manualControl: EManualEntryControl.Sensitive } })).toEqual([]);
  });

  it('lets through an entry the level does not hold for', () => {
    expect(find({ account: blocked, check: { isManualBlockApplied: false } })).toEqual([]);
  });

  it('saves a draft whose line was on the account before it was blocked', () => {
    expect(find({ account: blocked, check: { savedLine: { ...LINE } } })).toEqual([issue(WARNING)]);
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

  it('lets a reversal keep the date of the entry it turns around, long past', () => {
    expect(find({ line: { dueDate: '2026-01-31' }, check: { isReversal: true } })).toEqual([]);
  });

  it('compares with nothing while the draft has no document date', () => {
    expect(find({ line: { dueDate: '2026-07-09' }, check: { documentDate: null } })).toEqual([]);
  });
});
