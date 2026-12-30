/**
 * One path per module of the side menu (Figma "Sidebar" → "Phân hệ"). A module's pages live
 * under its path, e.g. the partner directory under "Danh mục", so the menu marks the module
 * on all of them.
 */
export const APP_PATHS = {
  overview: '/',
  approvals: '/approvals',
  cash: '/cash',
  bank: '/bank',
  purchasing: '/purchasing',
  sales: '/sales',
  tools: '/tools',
  fixedAssets: '/fixed-assets',
  payroll: '/payroll',
  tax: '/tax',
  ledger: '/ledger',
  journal: '/ledger/journal',
  journalDrafts: '/ledger/journal/drafts',
  generalLedger: '/ledger/general-ledger',
  subLedger: '/ledger/sub-ledger',
  trialBalance: '/ledger/balances',
  partyBalances: '/ledger/party-balances',
  journalEntries: '/ledger/entries',
  journalEntryNew: '/ledger/entries/new',
  reconciliation: '/ledger/reconciliation',
  payrollImports: '/ledger/payroll-imports',
  entryImports: '/ledger/entry-imports',
  cashFlow: '/ledger/cash-flow',
  reports: '/reports',
  catalogs: '/catalogs',
  partners: '/catalogs/partners',
  partnerImport: '/catalogs/partners/import',
  partnerMergeSuggestions: '/catalogs/partners/merge-suggestions',
  accounts: '/catalogs/accounts',
  fiscalYears: '/catalogs/fiscal-years',
  accountingPolicies: '/catalogs/accounting-policies',
  currencies: '/catalogs/currencies',
  cashSources: '/catalogs/cash-sources',
  expenseItems: '/catalogs/expense-items',
  projects: '/catalogs/projects',
  voucherTypes: '/catalogs/voucher-types',
  numberingRules: '/catalogs/numbering-rules',
  sampleEntries: '/catalogs/sample-entries',
  defaultAccounts: '/catalogs/default-accounts',
  reportLines: '/catalogs/report-lines',
  cashFlowMappings: '/catalogs/cash-flow-mappings',
  misaAccounts: '/catalogs/misa-accounts',
  system: '/system',
  users: '/system/users',
  companies: '/system/companies',
  departments: '/system/departments',
  employees: '/system/employees',
  payrollApprovals: '/system/payroll-approvals',
  roles: '/system/roles',
  accessReview: '/system/access-review',
  sessions: '/system/sessions',
  ceoApprovals: '/system/ceo-approvals',
} as const;

/**
 * The search param of "Danh mục › Nguồn tiền" that names the source selected (QT-93 a): set after
 * a write, and by the links that lead to a source ("Mở bản ghi đích", the lock of a custodian).
 */
export const CASH_SOURCE_PARAM = 'source';

/**
 * Set by "Mở bản ghi đích" only, and dropped once followed: the list may turn its filter to show
 * the source. Without it an address, as on "Back", keeps the filters it has.
 */
export const CASH_SOURCE_LINKED_PARAM = 'linked';

/**
 * The search param of "Danh mục › Chính sách kế toán" that names the tab shown, and the tab that
 * holds the control parameters ("Mở bản ghi đích" of a parameter).
 */
export const POLICY_TAB_PARAM = 'tab';
export const POLICY_CHOICES_TAB = 'choices';
