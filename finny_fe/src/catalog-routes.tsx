import { APP_PATHS } from '@/constants';
import { ACCOUNTS_PATH } from '@/features/account';
import { FISCAL_YEARS_PATH } from '@/features/fiscal-year';
import {
  AccountingPoliciesPage,
  AccountsPage,
  CashFlowMappingsPage,
  CashSourcesPage,
  CurrenciesPage,
  DefaultAccountsPage,
  EXPENSE_CATALOG_ROUTES,
  FiscalYearPeriodsPage,
  FiscalYearsPage,
  LeaveGuard,
  MisaAccountsPage,
  NumberingRulesPage,
  ReportLinesPage,
  SampleEntriesPage,
  VoucherTypePage,
  VoucherTypesPage,
} from '@/pages';

import type { RouteObject } from 'react-router';

const catalogPages: RouteObject[] = [
  // FIN-02 UC 4.1, 4.2.
  { path: ACCOUNTS_PATH, element: <AccountsPage /> },
  // FIN-02 UC 4.6.
  { path: APP_PATHS.misaAccounts, element: <MisaAccountsPage /> },
  // FIN-02 UC 4.13, 4.16.
  { path: APP_PATHS.currencies, element: <CurrenciesPage /> },
  { path: APP_PATHS.cashSources, element: <CashSourcesPage /> },
  // FIN-02 UC 4.7.
  { path: APP_PATHS.accountingPolicies, element: <AccountingPoliciesPage /> },
  ...EXPENSE_CATALOG_ROUTES,
  // FIN-02 UC 4.17.
  { path: APP_PATHS.numberingRules, element: <NumberingRulesPage /> },
  // FIN-02 UC 4.10: the list, and one type or "Thêm loại chứng từ".
  { path: APP_PATHS.voucherTypes, element: <VoucherTypesPage /> },
  { path: `${APP_PATHS.voucherTypes}/:id`, element: <VoucherTypePage /> },
  // FIN-02 UC 4.11, 4.12.
  { path: APP_PATHS.sampleEntries, element: <SampleEntriesPage /> },
  { path: APP_PATHS.defaultAccounts, element: <DefaultAccountsPage /> },
  // FIN-02 UC 4.5, 4.19.
  { path: APP_PATHS.reportLines, element: <ReportLinesPage /> },
  { path: APP_PATHS.cashFlowMappings, element: <CashFlowMappingsPage /> },
  // FIN-02 UC 4.3: the years, and the periods of one year.
  {
    path: FISCAL_YEARS_PATH,
    children: [
      { index: true, element: <FiscalYearsPage /> },
      { path: ':id', element: <FiscalYearPeriodsPage /> },
    ],
  },
];

/**
 * The catalogue screens of FIN-02, inside the frame of the app (`router.tsx`), all under the one
 * question about unsaved input.
 */
export const catalogRoutes: RouteObject[] = [{ element: <LeaveGuard />, children: catalogPages }];
