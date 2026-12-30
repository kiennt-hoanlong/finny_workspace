import {
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
  EManualEntryControl,
} from '@finny/shared';
import { BalanceNature, CashSourceStatus, ExpenseItemStatus } from '@prisma/client';
import { TLineIssue } from './journal-issue.reference.rules';
import {
  composeDimensionIssue,
  findRequirementIssues,
  IRequirementIssueCheck,
} from './journal-issue.requirement.rules';
import type { IPostingAccount } from './ledger-catalog.service';

const { Error: ERROR, Warning: WARNING } = EJournalIssueSeverity;
const { Employee, Department, ExpenseItem, Project } = EJournalLineDimension;

const ACCOUNT: IPostingAccount = {
  id: 'account',
  code: '6427',
  name: 'Chi phí dịch vụ mua ngoài',
  parentIds: ['account-above', 'account-top'],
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
  dueDateSource: null,
};

type TLine = IRequirementIssueCheck['line'];

const LINE: TLine = {
  accountId: 'account',
  partnerId: null,
  employeeId: null,
  departmentId: null,
  expenseItemId: null,
  projectId: null,
  fundSourceId: null,
};

const expenseItem = (id: string, isProjectCost: boolean) => ({
  id,
  code: id.toUpperCase(),
  status: ExpenseItemStatus.ACTIVE,
  isDeductible: true,
  isProjectCost,
  isPayrollItem: false,
});

const fund = (id: string, accountId: string) => ({
  id,
  code: id.toUpperCase(),
  accountId,
  currencyCode: 'VND',
  status: CashSourceStatus.ACTIVE,
});

const REFERENCES: IRequirementIssueCheck['references'] = {
  expenseItems: new Map([
    ['item', expenseItem('item', false)],
    ['item-project', expenseItem('item-project', true)],
  ]),
  cashSources: new Map([
    ['fund', fund('fund', 'account')],
    ['fund-above', fund('fund-above', 'account-top')],
    ['fund-of-another-account', fund('fund-of-another-account', 'account-1121')],
  ]),
};

const find = (account: Partial<IPostingAccount> = {}, line: Partial<TLine> = {}): TLineIssue[] =>
  findRequirementIssues({
    line: { ...LINE, ...line },
    account: { ...ACCOUNT, ...account },
    references: REFERENCES,
  });

const required = (code: EJournalIssueCode, field: string): TLineIssue => ({
  code,
  severity: WARNING,
  field,
  params: { accountCode: '6427' },
});

it('asks nothing of a line its account asks nothing of', () => {
  expect(find()).toEqual([]);
});

describe('the party of a line (QT-12, UC 4.4 exception 6a)', () => {
  const account = { tracksPartner: true };

  it('asks who the amount is about', () => {
    expect(find(account)).toEqual([required(EJournalIssueCode.LinePartyRequired, 'partnerId')]);
  });

  it('takes a partner', () => {
    expect(find(account, { partnerId: 'partner' })).toEqual([]);
  });

  it('takes an employee for the party (QT-12 a)', () => {
    expect(find(account, { employeeId: 'employee' })).toEqual([]);
  });
});

describe('the fund source of a line (QT-13, UC 4.4 exception 6b)', () => {
  const account = { requiresCashSource: true };
  const missing = required(EJournalIssueCode.LineFundSourceRequired, 'fundSourceId');

  it('asks which fund or bank account the money is in', () => {
    expect(find(account)).toEqual([missing]);
  });

  it('takes a fund source of the account, or of one above it (Bảng 4.2b row 9)', () => {
    expect(find(account, { fundSourceId: 'fund' })).toEqual([]);
    expect(find(account, { fundSourceId: 'fund-above' })).toEqual([]);
  });

  it('refuses even a draft with the fund source of another account (UC 4.2, 4f)', () => {
    expect(find(account, { fundSourceId: 'fund-of-another-account' })).toEqual([
      {
        code: EJournalIssueCode.LineFundSourceOtherAccount,
        severity: ERROR,
        field: 'fundSourceId',
        params: { reference: 'FUND-OF-ANOTHER-ACCOUNT', accountCode: '6427' },
      },
    ]);
  });

  it('leaves a fund source that is not found to the check of references', () => {
    expect(find(account, { fundSourceId: 'fund-unknown' })).toEqual([]);
  });
});

describe('the dimensions an account asks for (QT-14a, UC 4.4 exception 6c)', () => {
  it.each<[Partial<IPostingAccount>, EJournalLineDimension, string, Partial<TLine>]>([
    [{ requiresEmployee: true }, Employee, 'employeeId', { employeeId: 'employee' }],
    [{ requiresDepartment: true }, Department, 'departmentId', { departmentId: 'department' }],
    [{ requiresExpenseItem: true }, ExpenseItem, 'expenseItemId', { expenseItemId: 'item' }],
    [{ requiresProject: true }, Project, 'projectId', { projectId: 'project' }],
  ])('with %j asks for %s', (account, dimension, field, filled) => {
    expect(find(account)).toEqual([composeDimensionIssue(dimension, field, '6427')]);
    expect(find(account, filled)).toEqual([]);
  });

  it('saves a draft that still lacks one (UC 4.2 step 9)', () => {
    expect(composeDimensionIssue(Department, 'departmentId', '6427')).toEqual({
      code: EJournalIssueCode.LineDimensionRequired,
      severity: WARNING,
      field: 'departmentId',
      params: { dimension: Department, accountCode: '6427' },
    });
  });

  it('asks for the project of "Chi phí cho dự án" on any account (FIN-02 QT-40 b)', () => {
    expect(find({}, { expenseItemId: 'item-project' })).toEqual([
      composeDimensionIssue(Project, 'projectId', '6427'),
    ]);
  });

  it('asks for no project with another expense item', () => {
    expect(find({}, { expenseItemId: 'item' })).toEqual([]);
  });

  it('lists what is missing in the order of the form', () => {
    const account = { tracksPartner: true, requiresCashSource: true, requiresDepartment: true };

    expect(find(account).map(({ code }) => code)).toEqual([
      EJournalIssueCode.LinePartyRequired,
      EJournalIssueCode.LineFundSourceRequired,
      EJournalIssueCode.LineDimensionRequired,
    ]);
  });
});
