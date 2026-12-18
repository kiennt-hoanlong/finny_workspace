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
  journalEntryNew: '/ledger/entries/new',
  reconciliation: '/ledger/reconciliation',
  payrollImports: '/ledger/payroll-imports',
  entryImports: '/ledger/entry-imports',
  reports: '/reports',
  catalogs: '/catalogs',
  partners: '/catalogs/partners',
  accounts: '/catalogs/accounts',
  system: '/system',
  users: '/system/users',
  companies: '/system/companies',
  departments: '/system/departments',
  employees: '/system/employees',
  payrollApprovals: '/system/payroll-approvals',
  roles: '/system/roles',
  accessReview: '/system/access-review',
  sessions: '/system/sessions',
} as const;
