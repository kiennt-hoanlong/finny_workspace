import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';

import { makeMonthlyPeriods } from './fiscal-year';
import { hoanLongFixture, sessionUserFixture } from './msw/fixtures';
import { server } from './msw/server';

import type {
  IAccountingPeriodView,
  IFiscalYearDefaults,
  IFiscalYearView,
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
  years?: IFiscalYearView[];
  defaults?: IFiscalYearDefaults;
  periods?: IAccountingPeriodView[];
  route?: string;
}

/**
 * The app at "Danh mục › Năm và kỳ" with a backend that reads `years`. The test adds the writes it
 * checks with `server.use`, and changes `db.years` to what a write leaves behind.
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
  const db = { years, listRequests: [] as string[] };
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
    http.get('*/api/backend/fiscal-years/:id/periods', ({ params }) => {
      const year = db.years.find(({ id }) => id === params.id);
      if (!year) return new HttpResponse(null, { status: 404 });
      return HttpResponse.json(periods ?? makeMonthlyPeriods(year.year, year.lockedPeriodCount));
    }),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return { router, queryClient, db };
};
