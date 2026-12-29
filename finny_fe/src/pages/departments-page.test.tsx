import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EDepartmentStaffIssue,
  EPermissionAction,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  mindraFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';
import { ToastProvider } from '@mindra-ui';

import { routes } from '../router';

import type { TLocale } from '@/i18n';

const VIEW = composePermissionCode(EAuditModule.Fin01Hr, EPermissionAction.View);
const MINDRA = { ...mindraFixture, name: 'Công ty TNHH Mindra', shortName: 'Mindra' };

/** The whole app at `search` of the department page, for the head of HR working at Mindra. */
const renderPage = (search = '', locale: TLocale = 'vi') => {
  const route = `/system/departments${search}`;
  window.history.replaceState(null, '', route);
  stubViewportWidth(1440);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany: MINDRA, permissions: [VIEW] }),
    ),
  );
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <I18nProvider locale={locale}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
};

const press = async (name: string): Promise<void> =>
  userEvent.click(await screen.findByRole('button', { name }));

/** The rows of the tree, each as its text. */
const findRows = async (): Promise<string[]> =>
  within(await screen.findByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.textContent);

/** The backend answers `path` of a department with a refusal. */
const refuse = (path: string, body: object, status = 409): void => {
  server.use(
    http.post(`*/api/backend/departments/:id/${path}`, () =>
      HttpResponse.json({ message: 'refused', mentions: [], ...body }, { status }),
    ),
  );
};

const STAFF_LEFT = {
  code: EApiErrorCode.DepartmentHasStaff,
  mentions: ['Bộ phận QC'],
  details: [
    { code: EDepartmentStaffIssue.ActiveEmployees, count: 3 },
    { code: EDepartmentStaffIssue.Head },
  ],
};
const EMPLOYEES_LEFT =
  'Phòng ban Bộ phận QC còn 3 nhân viên đang làm việc. Hãy vào màn hình Nhân viên, chuyển họ sang phòng ban khác trước khi ngừng dùng';
const HEAD_LEFT = 'Phòng ban Bộ phận QC còn trưởng phòng. Hãy bỏ trưởng phòng trước khi ngừng dùng';

describe('department page, UC 4.7 as specified', () => {
  beforeAll(stubModalDialogs);

  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  describe('"Ngừng dùng" (step 5)', () => {
    it('US-07 R62 says who is still there, the employees first, a line each (5c)', async () => {
      refuse('deactivate', STAFF_LEFT);
      renderPage('?department=d-qc');
      await findRows();

      await press('Ngừng dùng');

      const employees = await screen.findByText(EMPLOYEES_LEFT);
      const head = screen.getByText(HEAD_LEFT);
      expect(employees.compareDocumentPosition(head)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(employees).not.toContainElement(head);
    });
  });
});
