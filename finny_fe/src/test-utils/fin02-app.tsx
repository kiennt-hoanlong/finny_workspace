import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import { ToastProvider } from '@mindra-ui';

import { hoanLongFixture, sessionUserFixture } from './msw/fixtures';
import { server } from './msw/server';

import type { IWorkingCompany } from '@finny/shared';
import type { RouteObject } from 'react-router';

const { View, Create, Update, Delete } = EPermissionAction;

interface IFin02AppOptions {
  /** The route table of the app: the test passes it, test-utils import no page. */
  routes: RouteObject[];
  route: string;
  /** The cells of FIN-02 the user holds at the working company. */
  actions?: EPermissionAction[];
  /** View of FIN-13: the links to the books show. */
  canViewLedger?: boolean;
  company?: IWorkingCompany;
  isAdministrator?: boolean;
  /** Whether "Xác nhận của Tổng giám đốc" shows (FIN-21 4.9 bước 4). */
  isApprovalParticipant?: boolean;
}

/**
 * The whole app at `route`, signed in at `company` with `actions` of FIN-02, with the toasts of
 * the corner. The test answers the reads and writes it checks with `server.use`.
 */
export const renderFin02App = ({
  routes,
  route,
  actions = [View, Create, Update, Delete],
  canViewLedger = false,
  company = hoanLongFixture,
  isAdministrator = false,
  isApprovalParticipant = false,
}: IFin02AppOptions) => {
  // nuqs reads the search params of the window as well as the router's.
  window.history.replaceState(null, '', route);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: company,
        permissions: [
          ...actions.map((action) => composePermissionCode(EAuditModule.Fin02, action)),
          ...(canViewLedger ? [composePermissionCode(EAuditModule.Fin13, View)] : []),
        ],
        isAdministrator,
      }),
    ),
    http.get('*/api/backend/approvals/access', () =>
      HttpResponse.json({ isVisible: isApprovalParticipant }),
    ),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
  return { router, queryClient };
};
