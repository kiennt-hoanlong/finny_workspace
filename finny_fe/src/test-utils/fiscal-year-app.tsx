import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import { ToastProvider } from '@mindra-ui';

import { makeMonthlyPeriods } from './fiscal-year';
import { hoanLongFixture, sessionUserFixture } from './msw/fixtures';
import { server } from './msw/server';

import type {
  IAccountingPeriodListItem,
  IFiscalYearDefaults,
  IFiscalYearDetail,
  IWorkingCompany,
} from '@finny/shared';
import type { RouteObject } from 'react-router';

const { View, Create, Update, Delete } = EPermissionAction;

export const FISCAL_YEARS_ROUTE = '/catalogs/fiscal-years';

/** What the form opens with at a company that has no year yet, for a chief accountant. */
export const firstYearDefaultsFixture: IFiscalYearDefaults = {
  isFirstYear: true,
  year: 2026,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  canChooseFirstPeriod: true,
};

interface IFiscalYearAppOptions {
  /** The route table of the app: the test passes it, test-utils import no page. */
  routes: RouteObject[];
  actions?: EPermissionAction[];
  company?: IWorkingCompany;
  isAdministrator?: boolean;
  years?: IFiscalYearDetail[];
  defaults?: IFiscalYearDefaults;
  periods?: IAccountingPeriodListItem[];
  route?: string;
}

/**
 * The app at "Danh mục › Năm và kỳ" with a backend that reads `years` and the periods of each (the
 * `status` filter applied). The test adds the writes it checks with `server.use`, and changes
 * `db.years` or `db.periods` to what a write leaves behind.
 */
export const renderFiscalYearApp = ({
  routes,
  actions = [View, Create, Update, Delete],
  company = hoanLongFixture,
  isAdministrator = false,
  years = [],
  defaults = firstYearDefaultsFixture,
  periods,
  route = FISCAL_YEARS_ROUTE,
}: IFiscalYearAppOptions) => {
  // nuqs reads the search params of the window as well as the router's.
  window.history.replaceState(null, '', route);
  const db = {
    years,
    periods: periods ?? null,
    listRequests: [] as string[],
    periodRequests: [] as string[],
  };
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: company,
        permissions: actions.map((action) => composePermissionCode(EAuditModule.Fin02, action)),
        isAdministrator,
      }),
    ),
    http.get('*/api/backend/fiscal-years/defaults', () => HttpResponse.json(defaults)),
    http.get('*/api/backend/fiscal-years', ({ request }) => {
      const { search, searchParams } = new URL(request.url);
      db.listRequests.push(search);
      const status = searchParams.get('status');
      return HttpResponse.json(db.years.filter((year) => !status || year.status === status));
    }),
    http.get('*/api/backend/fiscal-years/:id', ({ params }) => {
      const year = db.years.find(({ id }) => id === params.id);
      return year ? HttpResponse.json(year) : new HttpResponse(null, { status: 404 });
    }),
    http.get('*/api/backend/fiscal-years/:id/periods', ({ params, request }) => {
      const year = db.years.find(({ id }) => id === params.id);
      if (!year) return new HttpResponse(null, { status: 404 });
      const { search, searchParams } = new URL(request.url);
      db.periodRequests.push(search);
      const status = searchParams.get('status');
      const rows = db.periods ?? makeMonthlyPeriods(year.year, year.lockedPeriodCount);
      return HttpResponse.json(rows.filter((period) => !status || period.status === status));
    }),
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
  return { router, queryClient, db };
};

/** Chooses `name` in the actions menu at the end of a row of periods (Figma 743:99905). */
export const choosePeriodAction = async (row: HTMLElement, name: string): Promise<void> => {
  await userEvent.click(within(row).getByRole('button'));
  await userEvent.click(await screen.findByRole('menuitem', { name }));
};
