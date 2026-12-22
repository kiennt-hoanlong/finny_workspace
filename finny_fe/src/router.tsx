import { APP_PATHS } from '@/constants';
import { ACCOUNTS_PATH } from '@/features/account';
import {
  CHANGE_PASSWORD_PATH,
  GuestOnly,
  LOGIN_PATH,
  PROFILE_PATH,
  RequireAuth,
} from '@/features/auth';
import { COMPANIES_PATH } from '@/features/company';
import { DEPARTMENTS_PATH } from '@/features/department';
import { EMPLOYEES_PATH } from '@/features/employee';
import { FISCAL_YEARS_PATH } from '@/features/fiscal-year';
import {
  ACCOUNTING_PATH,
  CASH_FLOW_PATH,
  GENERAL_LEDGER_PATH,
  JOURNAL_DRAFTS_PATH,
  JOURNAL_ENTRY_AMEND_ROUTE,
  JOURNAL_ENTRY_EDIT_ROUTE,
  JOURNAL_ENTRY_REVERSE_ROUTE,
  JOURNAL_ENTRY_ROUTE,
  JOURNAL_PATH,
  NEW_JOURNAL_ENTRY_PATH,
  PARTY_BALANCES_PATH,
  PAYROLL_IMPORT_ROUTE,
  PAYROLL_IMPORTS_PATH,
  RECONCILIATION_PATH,
  SUB_LEDGER_PATH,
  TRIAL_BALANCE_PATH,
} from '@/features/journal';
import { PARTNERS_PATH } from '@/features/partner';
import { USERS_PATH } from '@/features/user';
import {
  AccessReviewPage,
  AccountingPage,
  AccountingPoliciesPage,
  AccountsPage,
  AmendJournalEntryPage,
  AppLayout,
  CashFlowPage,
  CashSourcesPage,
  CatalogsPage,
  CeoApprovalsPage,
  ChangePasswordPage,
  CompaniesPage,
  CompanyDetailPage,
  CurrenciesPage,
  DepartmentsPage,
  EditJournalEntryPage,
  EditPartnerPage,
  EmployeeDetailPage,
  EmployeesPage,
  EXPENSE_CATALOG_ROUTES,
  FiscalYearPeriodsPage,
  FiscalYearsPage,
  GeneralLedgerPage,
  HomePage,
  ImportPartnersPage,
  JournalDraftsPage,
  JournalEntryPage,
  JournalPage,
  LoginPage,
  NewJournalEntryPage,
  NewPartnerPage,
  NotFoundPage,
  PartnerCodeChangePage,
  PartnerDetailPage,
  PartnerMergeSuggestionPage,
  PartnerMergeSuggestionsPage,
  PartnerPagesLayout,
  PartnersPage,
  PartyBalancesPage,
  PayrollApprovalsPage,
  PayrollImportPage,
  PayrollImportsPage,
  ProfilePage,
  ReconciliationPage,
  ReverseJournalEntryPage,
  RolesPage,
  RootLayout,
  RouteError,
  SessionsPage,
  SubLedgerPage,
  SystemPage,
  TrialBalancePage,
  UserDetailPage,
  UsersPage,
} from '@/pages';

import type { RouteObject } from 'react-router';

/**
 * Guests only reach the login page, a full-screen page of its own. Every other page needs a
 * signed-in user and sits in `AppLayout`, under the path of its module from `APP_PATHS` (e.g.
 * `catalogs/partners`), so the side menu marks that module. No locale in URLs: the language
 * comes from a cookie / the browser.
 */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    // Last resort, for a failure of the frames themselves.
    errorElement: <RouteError />,
    children: [
      {
        element: <GuestOnly />,
        children: [{ path: LOGIN_PATH, element: <LoginPage />, errorElement: <RouteError /> }],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              {
                // Inside the frame: a failing page keeps the side menu and the header.
                errorElement: <RouteError />,
                children: [
                  { index: true, element: <HomePage /> },
                  { path: APP_PATHS.catalogs, element: <CatalogsPage /> },
                  // FIN-02 UC 4.1, 4.2.
                  { path: ACCOUNTS_PATH, element: <AccountsPage /> },
                  // FIN-02 UC 4.13, 4.16.
                  { path: APP_PATHS.currencies, element: <CurrenciesPage /> },
                  { path: APP_PATHS.cashSources, element: <CashSourcesPage /> },
                  // FIN-02 UC 4.7.
                  { path: APP_PATHS.accountingPolicies, element: <AccountingPoliciesPage /> },
                  ...EXPENSE_CATALOG_ROUTES,
                  // FIN-02 UC 4.3: the years, and the periods of one year.
                  {
                    path: FISCAL_YEARS_PATH,
                    children: [
                      { index: true, element: <FiscalYearsPage /> },
                      { path: ':id', element: <FiscalYearPeriodsPage /> },
                    ],
                  },
                  {
                    path: PARTNERS_PATH,
                    children: [
                      {
                        // Every page of the directory needs View on FIN-03 (QT-19 a).
                        element: <PartnerPagesLayout />,
                        children: [
                          { index: true, element: <PartnersPage /> },
                          { path: 'new', element: <NewPartnerPage /> },
                          { path: 'import', element: <ImportPartnersPage /> },
                          { path: 'merge-suggestions', element: <PartnerMergeSuggestionsPage /> },
                          {
                            path: 'merge-suggestions/:suggestionId',
                            element: <PartnerMergeSuggestionPage />,
                          },
                          { path: ':id', element: <PartnerDetailPage /> },
                          { path: ':id/edit', element: <EditPartnerPage /> },
                        ],
                      },
                      // A code-change request needs no cell of FIN-03: the CEO who approves it may
                      // not see the directory (Q21).
                      { path: 'code-changes/:changeId', element: <PartnerCodeChangePage /> },
                    ],
                  },
                  // The landing page of "Kế toán" (FIN-13 UC 4.7 bước 12).
                  { path: ACCOUNTING_PATH, element: <AccountingPage /> },
                  // "Thêm bút toán" (FIN-13 UC 4.2).
                  { path: NEW_JOURNAL_ENTRY_PATH, element: <NewJournalEntryPage /> },
                  // "Sửa bút toán nháp" (FIN-13 UC 4.2).
                  { path: JOURNAL_ENTRY_EDIT_ROUTE, element: <EditJournalEntryPage /> },
                  // "Sửa bút toán" of a posted entry (FIN-13 UC 4.5, QT-19).
                  { path: JOURNAL_ENTRY_AMEND_ROUTE, element: <AmendJournalEntryPage /> },
                  // "Sổ sách" (FIN-13 UC 4.7): each of its tabs is a route.
                  { path: JOURNAL_PATH, element: <JournalPage /> },
                  { path: GENERAL_LEDGER_PATH, element: <GeneralLedgerPage /> },
                  { path: SUB_LEDGER_PATH, element: <SubLedgerPage /> },
                  { path: JOURNAL_DRAFTS_PATH, element: <JournalDraftsPage /> },
                  // An entry of the journal, in every status (FIN-13 UC 4.7 bước 9).
                  { path: JOURNAL_ENTRY_ROUTE, element: <JournalEntryPage /> },
                  // "Đảo bút toán" of a posted entry (FIN-13 UC 4.5 luồng ghi đảo).
                  { path: JOURNAL_ENTRY_REVERSE_ROUTE, element: <ReverseJournalEntryPage /> },
                  // "Số dư" (FIN-13 UC 4.8): its two tabs are two pages.
                  { path: TRIAL_BALANCE_PATH, element: <TrialBalancePage /> },
                  { path: PARTY_BALANCES_PATH, element: <PartyBalancesPage /> },
                  // "Lương nhập bù" (FIN-13 UC 4.16): the payroll files of the catch-up months.
                  { path: PAYROLL_IMPORTS_PATH, element: <PayrollImportsPage /> },
                  { path: PAYROLL_IMPORT_ROUTE, element: <PayrollImportPage /> },
                  // "Đối soát số dư" (FIN-13 UC 4.13).
                  { path: RECONCILIATION_PATH, element: <ReconciliationPage /> },
                  // "Dòng tiền" (FIN-13 UC 4.14).
                  { path: CASH_FLOW_PATH, element: <CashFlowPage /> },
                  // The overview of "Hệ thống": the way to its screens (FIN-01 UC 4.12).
                  { path: APP_PATHS.system, element: <SystemPage /> },
                  {
                    path: USERS_PATH,
                    children: [
                      { index: true, element: <UsersPage /> },
                      { path: ':id', element: <UserDetailPage /> },
                    ],
                  },
                  {
                    path: COMPANIES_PATH,
                    children: [
                      { index: true, element: <CompaniesPage /> },
                      { path: ':id', element: <CompanyDetailPage /> },
                    ],
                  },
                  { path: DEPARTMENTS_PATH, element: <DepartmentsPage /> },
                  // FIN-01 UC 4.8.
                  {
                    path: EMPLOYEES_PATH,
                    children: [
                      { index: true, element: <EmployeesPage /> },
                      { path: ':id', element: <EmployeeDetailPage /> },
                    ],
                  },
                  { path: APP_PATHS.payrollApprovals, element: <PayrollApprovalsPage /> },
                  // FIN-01 UC 4.11 and 4.12.
                  { path: APP_PATHS.roles, element: <RolesPage /> },
                  { path: APP_PATHS.accessReview, element: <AccessReviewPage /> },
                  { path: APP_PATHS.sessions, element: <SessionsPage /> },
                  // FIN-21 UC 4.9: open to a CEO and to whoever sent a request.
                  { path: APP_PATHS.ceoApprovals, element: <CeoApprovalsPage /> },
                  { path: CHANGE_PASSWORD_PATH, element: <ChangePasswordPage /> },
                  // Needs no permission: every signed-in user has a profile (FIN-01 QT-33).
                  { path: PROFILE_PATH, element: <ProfilePage /> },
                  { path: '*', element: <NotFoundPage /> },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];
