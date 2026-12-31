import { ErrorState } from '@/components/common';
import { APP_PATHS } from '@/constants';
import { ResignedScreenReport } from '@/features/access';
import {
  CHANGE_PASSWORD_PATH,
  GuestOnly,
  LOGIN_PATH,
  PROFILE_PATH,
  RequireAuth,
  SessionGate,
} from '@/features/auth';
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
import { LARK_LINK_PATH, LARK_LINK_RETURN_PATH } from '@/features/lark-link';
import { NOTICE_OPEN_ROUTE } from '@/features/notice';
import { PARTNERS_PATH } from '@/features/partner';
import { isApiError } from '@/lib';
import {
  AccountingPage,
  AmendJournalEntryPage,
  AppLayout,
  CashFlowPage,
  CatalogsPage,
  CeoApprovalsPage,
  ChangePasswordPage,
  EditJournalEntryPage,
  EditPartnerPage,
  GeneralLedgerPage,
  HomePage,
  ImportPartnersPage,
  JournalDraftsPage,
  JournalEntryPage,
  JournalPage,
  LarkLinkPage,
  LarkLinkReturnPage,
  LarkOpenPage,
  LeaveGuard,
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
  PayrollImportPage,
  PayrollImportsPage,
  ProfilePage,
  ReconciliationPage,
  ReverseJournalEntryPage,
  RootLayout,
  RouteError,
  SessionUserChangedPage,
  SubLedgerPage,
  TrialBalancePage,
} from '@/pages';

import { catalogPages } from './catalog-routes';
import { systemPages } from './system-routes';

import type { RouteObject } from 'react-router';

const renderCheckError = (error: unknown, onRetry: () => void) => (
  <ErrorState
    error={error}
    onRetry={onRetry}
    requestId={isApiError(error) ? error.requestId : undefined}
  />
);

/**
 * Guests only reach the login page, a full-screen page of its own, as is the change of a temporary
 * password. Every other page needs a signed-in user and sits in `AppLayout`, under the path of its
 * module from `APP_PATHS` (e.g. `catalogs/partners`), so the side menu marks that module. No locale
 * in URLs: the language comes from a cookie / the browser.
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
        element: (
          <RequireAuth
            refusalReport={<ResignedScreenReport />}
            userChangedScreen={<SessionUserChangedPage />}
          />
        ),
        children: [
          // Outside the frame: whoever is on a temporary password has no other page (FIN-01 UC 4.2, 1a).
          // The session is asked about here too, as for the pages in the frame.
          {
            element: <SessionGate renderError={renderCheckError} />,
            errorElement: <RouteError />,
            children: [
              {
                // Its own: the guard of the frame is not above it, and never beside it.
                element: <LeaveGuard />,
                children: [{ path: CHANGE_PASSWORD_PATH, element: <ChangePasswordPage /> }],
              },
            ],
          },
          {
            element: <AppLayout />,
            children: [
              {
                // Every page of the frame goes here: the session is asked about before it opens (FIN-01 UC 4.1, 6a).
                element: <SessionGate renderError={renderCheckError} />,
                // Inside the frame: a failing page keeps the side menu and the header.
                errorElement: <RouteError />,
                children: [
                  {
                    // One question for every way out of a form (mục 6 dòng 19 g). A new page goes here.
                    element: <LeaveGuard />,
                    children: [
                      { index: true, element: <HomePage /> },
                      { path: APP_PATHS.catalogs, element: <CatalogsPage /> },
                      // FIN-02: the catalogue screens.
                      ...catalogPages,
                      // FIN-01, FIN-04: the screens of "Hệ thống".
                      ...systemPages,
                      // FIN-21 UC 4.9: open to a CEO and to whoever sent a request.
                      { path: APP_PATHS.ceoApprovals, element: <CeoApprovalsPage /> },
                      // Needs no permission: every signed-in user has a profile (FIN-01 QT-33).
                      { path: PROFILE_PATH, element: <ProfilePage /> },
                      // FIN-04 UC-03: one's own Lark account, and where Lark sends the person back.
                      { path: LARK_LINK_PATH, element: <LarkLinkPage /> },
                      { path: LARK_LINK_RETURN_PATH, element: <LarkLinkReturnPage /> },
                      // FIN-04 UC-04: where a button of a Lark message leads, on to its record.
                      { path: NOTICE_OPEN_ROUTE, element: <LarkOpenPage /> },
                      { path: '*', element: <NotFoundPage /> },
                    ],
                  },
                  // FIN-03 and FIN-13, out of `LeaveGuard`: their forms do not call `release` yet
                  // before a save leads to another page.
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
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];
