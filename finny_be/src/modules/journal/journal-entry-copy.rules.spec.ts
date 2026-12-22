import {
  EDepartmentStatus,
  EJournalEntryCopyKind,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EPartnerStatus,
  TJournalEntryCopyLine,
} from '@finny/shared';
import {
  CashSourceStatus,
  CatalogStatus,
  EmployeeStatus,
  ExpenseItemStatus,
  ProjectStatus,
} from '@prisma/client';
import { clearUnusableReferences, isCopyAllowed } from './journal-entry-copy.rules';
import type { ILineReferences } from './ledger-catalog.service';

const { Duplicate, Redo } = EJournalEntryCopyKind;
const { Draft, Posted, Reversed, Cancelled } = EJournalEntryStatus;

const byId = <TRow extends { id: string }>(...rows: TRow[]): Map<string, TRow> =>
  new Map(rows.map((row) => [row.id, row]));

const REFERENCES: ILineReferences = {
  partners: byId(
    { id: 'partner', code: 'KH001', status: EPartnerStatus.Active },
    { id: 'partner-stopped', code: 'KH002', status: EPartnerStatus.Inactive },
  ),
  employees: byId({ id: 'employee-resigned', code: 'NV002', status: EmployeeStatus.RESIGNED }),
  departments: byId({ id: 'department', code: 'KD', status: EDepartmentStatus.Active }),
  expenseItems: byId({
    id: 'item-stopped',
    code: 'CP-CU',
    status: ExpenseItemStatus.INACTIVE,
    isDeductible: true,
    isProjectCost: false,
    isPayrollItem: false,
  }),
  projects: byId({
    id: 'project-closed',
    code: 'DA03',
    status: ProjectStatus.CLOSED,
    customerPartnerId: 'partner',
  }),
  projectSubItems: byId({
    id: 'sub-item',
    projectId: 'project-closed',
    code: 'HM01',
    status: CatalogStatus.ACTIVE,
    costTypeStatus: ExpenseItemStatus.ACTIVE,
  }),
  cashSources: byId({
    id: 'fund',
    code: 'VCB',
    accountId: 'account',
    currencyCode: 'VND',
    status: CashSourceStatus.ACTIVE,
  }),
};

const ref = (id: string) => ({ id, code: id.toUpperCase(), name: id });

const LINE: TJournalEntryCopyLine = {
  lineNo: 2,
  pairNo: null,
  account: ref('account'),
  debit: 100,
  credit: 0,
  partner: null,
  employee: null,
  department: null,
  expenseItem: null,
  project: null,
  projectItem: null,
  fundSource: null,
  dueDate: null,
  foreignAmount: null,
  lineExchangeRate: null,
  rateType: null,
  rateOverrideReason: null,
  description: 'Thuê văn phòng',
};

describe('isCopyAllowed (QT-77)', () => {
  const source = (status: EJournalEntryStatus, over = {}) => ({
    status,
    kind: EJournalEntryKind.Normal,
    origin: EJournalEntryOrigin.Manual,
    ...over,
  });

  it('duplicates an entry made by hand in any status', () => {
    [Draft, Posted, Reversed, Cancelled].forEach((status) => {
      expect(isCopyAllowed(Duplicate, source(status))).toBe(true);
    });
  });

  it('makes an entry again only once it was reversed or cancelled', () => {
    expect(isCopyAllowed(Redo, source(Reversed))).toBe(true);
    expect(isCopyAllowed(Redo, source(Cancelled))).toBe(true);
    expect(isCopyAllowed(Redo, source(Posted))).toBe(false);
    expect(isCopyAllowed(Redo, source(Draft))).toBe(false);
  });

  it('copies neither a reversal nor an entry of a payroll import', () => {
    expect(isCopyAllowed(Duplicate, source(Posted, { kind: EJournalEntryKind.Reversal }))).toBe(
      false,
    );
    expect(
      isCopyAllowed(Redo, source(Cancelled, { origin: EJournalEntryOrigin.PayrollImport })),
    ).toBe(false);
  });
});

describe('clearUnusableReferences (QT-77 a)', () => {
  it('keeps what is in use, a resigned employee included', () => {
    const line = {
      ...LINE,
      partner: ref('partner'),
      employee: ref('employee-resigned'),
      department: ref('department'),
      fundSource: ref('fund'),
    };

    expect(clearUnusableReferences(line, REFERENCES)).toEqual({ line, cleared: [] });
  });

  it('empties what is out of use or gone, and names each field', () => {
    const { line, cleared } = clearUnusableReferences(
      { ...LINE, partner: ref('partner-stopped'), expenseItem: ref('item-stopped') },
      REFERENCES,
    );

    expect(cleared).toEqual(['partnerId', 'expenseItemId']);
    expect(line).toEqual({ ...LINE, partner: null, expenseItem: null });
  });

  it('empties a sub-item with its closed project, and keeps the account', () => {
    const { line, cleared } = clearUnusableReferences(
      { ...LINE, project: ref('project-closed'), projectItem: ref('sub-item') },
      REFERENCES,
    );

    expect(cleared).toEqual(['projectId', 'projectItemId']);
    expect(line).toEqual({ ...LINE, project: null, projectItem: null });
  });
});
