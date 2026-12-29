import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createBrowserRouter, createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import { ToastProvider } from '@mindra-ui';

import { hoanLongFixture, sessionUserFixture } from './msw/fixtures';
import { server } from './msw/server';

import type { IWorkingCompany, TPermissionCode } from '@finny/shared';
import type { RouteObject } from 'react-router';

import type { TAuthUser } from '@/features/auth';

const { View, Create, Update, Delete } = EPermissionAction;

interface IFin02AppOptions {
  /** The route table of the app: the test passes it, test-utils import no page. */
  routes: RouteObject[];
  route: string;
  /** The pages opened before it, for Back to lead to. */
  history?: string[];
  /**
   * Whether the router works on the history of the window, as in a browser: a Back changes the
   * address first, and nuqs hears of it as the router does. Await `opened`, and dispose the router.
   */
  hasBrowserHistory?: boolean;
  /** The cells of FIN-02 the user holds at the working company. */
  actions?: EPermissionAction[];
  /** Cells of other modules the user holds beside them. */
  permissions?: TPermissionCode[];
  /** View of FIN-13: the links to the books show. */
  canViewLedger?: boolean;
  company?: IWorkingCompany;
  isAdministrator?: boolean;
  /** What else the session says of the user, such as a temporary password. */
  user?: Partial<TAuthUser>;
  /** Whether "Xác nhận của Tổng giám đốc" shows (FIN-21 4.9 bước 4). */
  isApprovalParticipant?: boolean;
}

/** Reads again everything on screen, as coming back to the window does. */
export const rereadScreen = async (queryClient: QueryClient): Promise<void> =>
  act(async () => {
    await queryClient.refetchQueries({ type: 'active' });
    // TanStack Query tells the screen in a task of its own.
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });

/**
 * The whole app at `route`, signed in at `company` with `actions` of FIN-02, with the toasts of
 * the corner. The test answers the reads and writes it checks with `server.use`.
 */
export const renderFin02App = ({
  routes,
  route,
  history = [],
  hasBrowserHistory = false,
  actions = [View, Create, Update, Delete],
  permissions = [],
  canViewLedger = false,
  company = hoanLongFixture,
  isAdministrator = false,
  user = {},
  isApprovalParticipant = false,
}: IFin02AppOptions) => {
  // nuqs reads the search params of the window as well as the router's.
  const [firstRoute = route, ...laterRoutes] = [...history, route];
  window.history.replaceState(null, '', hasBrowserHistory ? firstRoute : route);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: company,
        permissions: [
          ...actions.map((action) => composePermissionCode(EAuditModule.Fin02, action)),
          ...(canViewLedger ? [composePermissionCode(EAuditModule.Fin13, View)] : []),
          ...permissions,
        ],
        isAdministrator,
        ...user,
      }),
    ),
    http.get('*/api/backend/approvals/access', () =>
      HttpResponse.json({ isVisible: isApprovalParticipant }),
    ),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = hasBrowserHistory
    ? createBrowserRouter(routes)
    : createMemoryRouter(routes, { initialEntries: [...history, route] });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
  const openLaterRoutes = async (): Promise<void> =>
    act(async () => {
      await laterRoutes.reduce<Promise<void>>(async (before, to) => {
        await before;
        await router.navigate(to);
      }, Promise.resolve());
    });
  return {
    router,
    queryClient,
    opened: hasBrowserHistory ? openLaterRoutes() : Promise.resolve(),
  };
};
