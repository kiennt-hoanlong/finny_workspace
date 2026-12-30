import {
  EAccountPostingBlock,
  EDepartmentStatus,
  EJournalEntryCopyKind,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EExchangeRateType,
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
import { account } from '../../testing/journal-issue.fixtures';
import { clearUnusableReferences, isCopyAllowed, refillCurrency } from './journal-entry-copy.rules';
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
  employees: byId(
    { id: 'employee', code: 'NV001', status: EmployeeStatus.ACTIVE },
    { id: 'employee-resigned', code: 'NV002', status: EmployeeStatus.RESIGNED },
  ),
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
    isDeductible: true,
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

const LINE = {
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
} satisfies TJournalEntryCopyLine;

describe('isCopyAllowed (QT-77)', () => {
  const source = (status: EJournalEntryStatus, over = {}) => ({
    status,
    kind: EJournalEntryKind.Normal,
    origin: EJournalEntryOrigin.Manual,
    ...over,
  });

  it.each([EJournalEntryOrigin.Manual, EJournalEntryOrigin.PayrollImport])(
    'duplicates an entry of %s in any status',
    (origin) => {
      [Draft, Posted, Reversed, Cancelled].forEach((status) => {
        expect(isCopyAllowed(Duplicate, source(status, { origin }))).toBe(true);
      });
    },
  );

  it('makes an entry again only once it was reversed or cancelled', () => {
    expect(isCopyAllowed(Redo, source(Reversed))).toBe(true);
    expect(isCopyAllowed(Redo, source(Cancelled))).toBe(true);
    expect(isCopyAllowed(Redo, source(Posted))).toBe(false);
    expect(isCopyAllowed(Redo, source(Draft))).toBe(false);
  });

  it('copies an entry made of a catch-up file as one made by hand (UC 4.17)', () => {
    const imported = { origin: EJournalEntryOrigin.EntryImport };
    expect(isCopyAllowed(Duplicate, source(Draft, imported))).toBe(true);
    expect(isCopyAllowed(Redo, source(Reversed, imported))).toBe(true);
    expect(isCopyAllowed(Redo, source(Posted, imported))).toBe(false);
  });

  it('makes one of a payroll import again as any other (UC 4.16)', () => {
    const { PayrollImport } = EJournalEntryOrigin;
    expect(isCopyAllowed(Redo, source(Cancelled, { origin: PayrollImport }))).toBe(true);
    expect(isCopyAllowed(Redo, source(Posted, { origin: PayrollImport }))).toBe(false);
  });

  it('copies neither a reversal nor an entry of a source document', () => {
    expect(isCopyAllowed(Duplicate, source(Posted, { kind: EJournalEntryKind.Reversal }))).toBe(
      false,
    );
    expect(
      isCopyAllowed(Redo, source(Cancelled, { origin: EJournalEntryOrigin.SourceDocument })),
    ).toBe(false);
  });
});

describe('clearUnusableReferences (QT-77 a)', () => {
  const today = { account: account('6427'), references: REFERENCES };

  it('keeps what is in use', () => {
    const line = {
      ...LINE,
      partner: ref('partner'),
      employee: ref('employee'),
      department: ref('department'),
      fundSource: ref('fund'),
    };

    expect(clearUnusableReferences(line, today)).toEqual({ line, cleared: [] });
  });

  it('empties what is out of use or gone, and names each field', () => {
    const { line, cleared } = clearUnusableReferences(
      { ...LINE, partner: ref('partner-stopped'), expenseItem: ref('item-stopped') },
      today,
    );

    expect(cleared).toEqual(['partnerId', 'expenseItemId']);
    expect(line).toEqual({ ...LINE, partner: null, expenseItem: null });
  });

  it('empties an employee who has resigned since: whoever copies the line names them again', () => {
    expect(clearUnusableReferences({ ...LINE, employee: ref('employee-resigned') }, today)).toEqual(
      { line: LINE, cleared: ['employeeId'] },
    );
  });

  it('empties an account no line may be written to, or that the company sees no more', () => {
    const stopped = account('6427', { block: EAccountPostingBlock.Inactive });
    const emptied = { line: { ...LINE, account: null }, cleared: ['accountId'] };

    expect(clearUnusableReferences(LINE, { ...today, account: stopped })).toEqual(emptied);
    expect(clearUnusableReferences(LINE, { ...today, account: undefined })).toEqual(emptied);
  });

  it('empties a sub-item with its closed project', () => {
    const { line, cleared } = clearUnusableReferences(
      { ...LINE, project: ref('project-closed'), projectItem: ref('sub-item') },
      today,
    );

    expect(cleared).toEqual(['projectId', 'projectItemId']);
    expect(line).toEqual({ ...LINE, project: null, projectItem: null });
  });
});

describe('refillCurrency ("Nhân bản", "Lập lại")', () => {
  const bank = account('1122', {
    requiresCashSource: true,
    tracksForeignCurrency: true,
    isForeignMonetaryItem: true,
  });
  const paid: TJournalEntryCopyLine = {
    ...LINE,
    debit: 0,
    credit: 12_700_000,
    foreignAmount: '500.00',
    lineExchangeRate: '25400.000000',
    rateType: EExchangeRateType.Book,
    rateOverrideReason: 'Theo sổ phụ ngân hàng',
  };
  const today = { entryCurrency: 'USD', account: bank, bookRate: '25500.000000' };

  it('fills the dong paid out at "Ghi sổ" in again, at the book rate of today', () => {
    expect(refillCurrency(paid, today)).toEqual({
      ...paid,
      credit: 12_750_000,
      lineExchangeRate: '25500.000000',
      rateOverrideReason: null,
    });
  });

  it('leaves them empty without a rate: the source is out of use, or holds too little', () => {
    expect(refillCurrency(paid, { ...today, bookRate: null })).toMatchObject({
      debit: 0,
      credit: 0,
      foreignAmount: '500.00',
      lineExchangeRate: null,
      rateType: EExchangeRateType.Book,
    });
  });

  it('keeps the two amounts of any other foreign line, its rate worked out of them', () => {
    const received = {
      ...paid,
      debit: 12_700_250,
      credit: 0,
      lineExchangeRate: '25400.000000',
      rateType: EExchangeRateType.Actual,
    };

    expect(refillCurrency(received, { ...today, bookRate: null })).toMatchObject({
      debit: 12_700_250,
      credit: 0,
      foreignAmount: '500.00',
      lineExchangeRate: '25400.500000',
    });
  });

  it('empties the rate an old line of an account in dong was saved with', () => {
    const expense = { ...paid, foreignAmount: null, debit: 1_000_000, credit: 0 };

    expect(refillCurrency(expense, { ...today, account: account('6427') })).toMatchObject({
      debit: 1_000_000,
      foreignAmount: null,
      lineExchangeRate: null,
      rateType: null,
    });
  });
});
