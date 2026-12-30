/**
 * What the specs of `findDraftIssues` and `findPostingIssues` check an entry against: a company
 * with a few accounts and catalogue rows, and a clean entry to change one thing of.
 */
import {
  EDocumentNumberSource,
  EJournalEntryInputMode,
  EJournalEntryOrigin,
  EManualEntryControl,
  EPartnerStatus,
  IJournalEntryLineInput,
} from '@finny/shared';
import { CashSourceStatus, ExpenseItemStatus } from '@prisma/client';
import type { IJournalIssueCheck, TIssueEntry } from '../modules/journal/journal-issue.rules';
import type { ILineReferences, IPostingAccount } from '../modules/journal/ledger-catalog.service';

export const account = (code: string, flags: Partial<IPostingAccount> = {}): IPostingAccount => ({
  id: `acc-${code}`,
  code,
  name: code,
  parentIds: [],
  block: null,
  substituteCode: null,
  manualControl: EManualEntryControl.Free,
  balanceNature: null,
  tracksPartner: false,
  tracksForeignCurrency: false,
  requiresEmployee: false,
  requiresDepartment: false,
  requiresProject: false,
  requiresExpenseItem: false,
  requiresCashSource: false,
  isForeignMonetaryItem: false,
  dueDateSource: null,
  ...flags,
});

const byId = <TRow extends { id: string }>(...rows: TRow[]): Map<string, TRow> =>
  new Map(rows.map((row) => [row.id, row]));

export const ACCOUNTS = byId(
  account('6427', { requiresExpenseItem: true }),
  account('1111', { requiresCashSource: true }),
  account('331', { tracksPartner: true, tracksForeignCurrency: true }),
  account('1122', {
    tracksForeignCurrency: true,
    requiresCashSource: true,
    isForeignMonetaryItem: true,
  }),
  account('515'),
  account('635'),
  account('5111'),
  account('4131'),
);

const fund = (id: string, accountId: string, currencyCode: string) => ({
  id,
  code: id.toUpperCase(),
  accountId,
  currencyCode,
  status: CashSourceStatus.ACTIVE,
});

const REFERENCES: ILineReferences = {
  partners: byId(
    { id: 'partner', code: 'KH001', status: EPartnerStatus.Active },
    { id: 'partner-stopped', code: 'KH002', status: EPartnerStatus.Inactive },
  ),
  employees: new Map(),
  departments: new Map(),
  expenseItems: byId({
    id: 'item',
    code: 'CP-VP',
    status: ExpenseItemStatus.ACTIVE,
    isDeductible: true,
    isProjectCost: false,
    isPayrollItem: false,
  }),
  projects: new Map(),
  projectSubItems: new Map(),
  cashSources: byId(fund('fund-cash', 'acc-1111', 'VND'), fund('fund-usd', 'acc-1122', 'USD')),
};

export const line = (
  values: Partial<IJournalEntryLineInput> & Pick<IJournalEntryLineInput, 'accountId'>,
): IJournalEntryLineInput => ({
  pairNo: null,
  debit: 0,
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
  ...values,
});

export const EXPENSE_LINE = line({
  id: 'line-1',
  accountId: 'acc-6427',
  debit: 500_000,
  expenseItemId: 'item',
});
export const CASH_LINE = line({
  id: 'line-2',
  accountId: 'acc-1111',
  credit: 500_000,
  fundSourceId: 'fund-cash',
});

/** Nợ 6427 / Có 1111 500.000: an office expense paid in cash. */
export const CLEAN_ENTRY: TIssueEntry = {
  postingDate: '2026-07-15',
  documentDate: '2026-07-14',
  documentTypeId: 'type-pkt',
  documentNumberSource: EDocumentNumberSource.System,
  documentNumber: null,
  currencyCode: 'VND',
  inputMode: EJournalEntryInputMode.Line,
  lines: [EXPENSE_LINE, CASH_LINE],
};

export const issueCheck = (overrides: Partial<IJournalIssueCheck> = {}): IJournalIssueCheck => ({
  entry: CLEAN_ENTRY,
  origin: EJournalEntryOrigin.Manual,
  isReversal: false,
  period: {
    period: {
      id: 'period-7',
      startDate: '2026-07-01',
      endDate: '2026-07-31',
      isOpen: true,
      fiscalYear: {
        id: 'year-2026',
        year: 2026,
        endDate: '2026-12-31',
        isOpen: true,
        statementsIssuedOn: null,
      },
    },
    issue: null,
  },
  firstPeriodStart: '2026-01-01',
  accounts: ACCOUNTS,
  references: REFERENCES,
  voucherType: {
    id: 'type-pkt',
    code: 'PKT',
    name: 'Phiếu kế toán',
    isActive: true,
    attachmentRules: [],
  },
  isCurrencyActive: true,
  ...overrides,
});

export const withLines = (...lines: IJournalEntryLineInput[]): Partial<IJournalIssueCheck> => ({
  entry: { ...CLEAN_ENTRY, lines },
});
