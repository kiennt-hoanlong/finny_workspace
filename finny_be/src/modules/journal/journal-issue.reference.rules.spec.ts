import {
  EDepartmentStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EPartnerStatus,
} from '@finny/shared';
import {
  CashSourceStatus,
  CatalogStatus,
  EmployeeStatus,
  ExpenseItemStatus,
  ProjectStatus,
} from '@prisma/client';
import {
  findReferenceIssues,
  TLineIssue,
  TLineReferenceValues,
} from './journal-issue.reference.rules';
import type { ILineReferences } from './ledger-catalog.service';

const { Error: ERROR } = EJournalIssueSeverity;

const byId = <TRow extends { id: string }>(...rows: TRow[]): Map<string, TRow> =>
  new Map(rows.map((row) => [row.id, row]));

const expenseItem = (id: string, code: string, status: ExpenseItemStatus) => ({
  id,
  code,
  status,
  isDeductible: true,
  isProjectCost: false,
  isPayrollItem: false,
});

const project = (
  id: string,
  code: string,
  status: ProjectStatus,
  customerPartnerId: string | null = 'customer',
) => ({ id, code, status, customerPartnerId });

const subItem = (
  id: string,
  code: string,
  status: CatalogStatus,
  costTypeStatus: ExpenseItemStatus = ExpenseItemStatus.ACTIVE,
) => ({ id, projectId: 'project', code, status, costTypeStatus, isDeductible: true });

const fund = (id: string, code: string, status: CashSourceStatus) => ({
  id,
  code,
  accountId: 'account',
  currencyCode: 'VND',
  status,
});

const REFERENCES: ILineReferences = {
  partners: byId(
    { id: 'partner', code: 'KH001', status: EPartnerStatus.Active },
    { id: 'partner-stopped', code: 'KH002', status: EPartnerStatus.Inactive },
    { id: 'partner-merged', code: 'KH003', status: EPartnerStatus.Merged },
  ),
  employees: byId(
    { id: 'employee', code: 'NV001', status: EmployeeStatus.ACTIVE },
    { id: 'employee-resigned', code: 'NV002', status: EmployeeStatus.RESIGNED },
  ),
  departments: byId(
    { id: 'department', code: 'KD', status: EDepartmentStatus.Active },
    { id: 'department-stopped', code: 'KHO', status: EDepartmentStatus.Inactive },
  ),
  expenseItems: byId(
    expenseItem('item', 'CP-VP', ExpenseItemStatus.ACTIVE),
    expenseItem('item-stopped', 'CP-CU', ExpenseItemStatus.INACTIVE),
    expenseItem('item-new', 'CP-MOI', ExpenseItemStatus.NOT_ACTIVATED),
  ),
  projects: byId(
    project('project', 'DA01', ProjectStatus.IN_PROGRESS),
    project('project-other', 'DA02', ProjectStatus.IN_PROGRESS),
    project('project-closed', 'DA03', ProjectStatus.CLOSED),
    project('project-internal', 'DA04', ProjectStatus.IN_PROGRESS, null),
  ),
  projectSubItems: byId(
    subItem('sub-item', 'HM01', CatalogStatus.ACTIVE),
    subItem('sub-item-stopped', 'HM02', CatalogStatus.INACTIVE),
    subItem('sub-item-cost-stopped', 'HM03', CatalogStatus.ACTIVE, ExpenseItemStatus.INACTIVE),
  ),
  cashSources: byId(
    fund('fund', 'VCB-01', CashSourceStatus.ACTIVE),
    fund('fund-closed', 'VCB-02', CashSourceStatus.INACTIVE),
    fund('fund-pending', 'VCB-03', CashSourceStatus.PENDING),
  ),
};

const NOTHING: TLineReferenceValues = {
  accountId: 'account',
  partnerId: null,
  employeeId: null,
  departmentId: null,
  expenseItemId: null,
  projectId: null,
  projectItemId: null,
  fundSourceId: null,
};

const IN_USE: TLineReferenceValues = {
  accountId: 'account',
  partnerId: 'partner',
  employeeId: 'employee',
  departmentId: 'department',
  expenseItemId: 'item',
  projectId: 'project',
  projectItemId: 'sub-item',
  fundSourceId: 'fund',
};

const find = (
  line: Partial<TLineReferenceValues>,
  saved?: { isDraft: boolean; line: Partial<TLineReferenceValues> },
): TLineIssue[] =>
  findReferenceIssues({
    line: { ...NOTHING, ...line },
    references: REFERENCES,
    savedLine: saved === undefined ? undefined : { ...NOTHING, ...saved.line },
    isDraft: saved?.isDraft ?? true,
  });

const onDraft = (line: Partial<TLineReferenceValues>) => ({ isDraft: true, line });
const onBooks = (line: Partial<TLineReferenceValues>) => ({ isDraft: false, line });

const outOfUse = (field: string, reference: string | null): TLineIssue => ({
  code: EJournalIssueCode.LineReferenceInactive,
  severity: ERROR,
  field,
  params: { reference },
});

const OUT_OF_USE: [Partial<TLineReferenceValues>, string, string | null][] = [
  [{ departmentId: 'department-stopped' }, 'departmentId', 'KHO'],
  [{ departmentId: 'department-of-another-company' }, 'departmentId', null],
  [{ expenseItemId: 'item-stopped' }, 'expenseItemId', 'CP-CU'],
  [{ expenseItemId: 'item-new' }, 'expenseItemId', 'CP-MOI'],
  [{ projectId: 'project-closed' }, 'projectId', 'DA03'],
  [{ projectId: 'project', projectItemId: 'sub-item-stopped' }, 'projectItemId', 'HM02'],
  [{ projectId: 'project', projectItemId: 'sub-item-unknown' }, 'projectItemId', null],
  [{ projectId: 'project', projectItemId: 'sub-item-cost-stopped' }, 'projectItemId', 'HM03'],
  [{ fundSourceId: 'fund-closed' }, 'fundSourceId', 'VCB-02'],
  [{ fundSourceId: 'fund-pending' }, 'fundSourceId', 'VCB-03'],
];

describe('findReferenceIssues (UC 4.2 exception 4e)', () => {
  it('finds nothing wrong with a line that points to nothing', () => {
    expect(find({})).toEqual([]);
  });

  it('lets a line point to what is in use', () => {
    expect(find(IN_USE)).toEqual([]);
  });

  it.each<[Partial<TLineReferenceValues>, string, string | null]>([
    [{ partnerId: 'partner-stopped' }, 'partnerId', 'KH002'],
    [{ partnerId: 'partner-merged' }, 'partnerId', 'KH003'],
    [{ partnerId: 'partner-of-another-company' }, 'partnerId', null],
    ...OUT_OF_USE,
  ])('refuses %j at %s', (line, field, reference) => {
    expect(find(line)).toEqual([outOfUse(field, reference)]);
  });

  it('refuses a sub-item of another project (FIN-02 QT-40 c)', () => {
    expect(find({ projectId: 'project-other', projectItemId: 'sub-item' })).toEqual([
      outOfUse('projectItemId', 'HM01'),
    ]);
  });

  it('refuses an internal project (FIN-02 4.15 3d, QT-40 b)', () => {
    expect(find({ projectId: 'project-internal' })).toEqual([
      {
        code: EJournalIssueCode.ProjectWithoutCustomer,
        severity: ERROR,
        field: 'projectId',
        params: { reference: 'DA04' },
      },
    ]);
  });

  it('lists what is out of use in the order of the form', () => {
    const issues = find({ fundSourceId: 'fund-closed', partnerId: 'partner-stopped' });

    expect(issues.map(({ field }) => field)).toEqual(['partnerId', 'fundSourceId']);
  });
});

describe('findReferenceIssues: the employee of a line (QT-12 b, UC 4.2 exception 4c)', () => {
  it('refuses an employee the company does not have', () => {
    expect(find({ employeeId: 'employee-of-another-company' })).toEqual([
      { code: EJournalIssueCode.LineEmployeeNotInCompany, severity: ERROR, field: 'employeeId' },
    ]);
  });

  it('lets an employee who has resigned be named (Bảng 4.2b row 5)', () => {
    expect(find({ employeeId: 'employee-resigned' })).toEqual([]);
  });
});

describe('findReferenceIssues: what a line keeps that went out of use since (quy-tac, Sửa)', () => {
  const stopped = { partnerId: 'partner-stopped' };

  it.each([onDraft, onBooks])('keeps a partner, on a draft too (%p)', (on) => {
    expect(find(stopped, on(stopped))).toEqual([]);
    expect(find({ partnerId: 'partner-merged' }, on({ partnerId: 'partner-merged' }))).toEqual([]);
  });

  it.each([onDraft, onBooks])('refuses a stopped partner in place of another (%p)', (on) => {
    expect(find(stopped, on({ partnerId: 'partner' }))).toEqual([outOfUse('partnerId', 'KH002')]);
  });

  it('keeps in the books a partner that is not there any more, not on a draft (FIN-03 4.8)', () => {
    const line = { partnerId: 'partner-deleted' };

    expect(find(line, onBooks(line))).toEqual([]);
    expect(find(line, onDraft(line))).toEqual([outOfUse('partnerId', null)]);
  });

  it.each(OUT_OF_USE)(
    'asks a draft to choose again, but not the books, with %j',
    (line, field, reference) => {
      expect(find(line, onDraft(line))).toEqual([outOfUse(field, reference)]);
      expect(find(line, onBooks(line))).toEqual([]);
    },
  );

  it('keeps in the books an employee the company no longer has, not on a draft', () => {
    const line = { employeeId: 'employee-gone' };

    expect(find(line, onBooks(line))).toEqual([]);
    expect(find(line, onDraft(line)).map(({ code }) => code)).toEqual([
      EJournalIssueCode.LineEmployeeNotInCompany,
    ]);
  });

  it('keeps in the books a project that became internal since, not on a draft', () => {
    const line = { projectId: 'project-internal' };

    expect(find(line, onBooks(line))).toEqual([]);
    expect(find(line, onDraft(line)).map(({ code }) => code)).toEqual([
      EJournalIssueCode.ProjectWithoutCustomer,
    ]);
  });

  it('keeps a sub-item only while its project is kept too', () => {
    const line = { projectId: 'project-other', projectItemId: 'sub-item' };

    expect(find(line, onBooks(line))).toEqual([]);
    expect(find(line, onBooks({ ...line, projectId: 'project' }))).toEqual([
      outOfUse('projectItemId', 'HM01'),
    ]);
  });
});
