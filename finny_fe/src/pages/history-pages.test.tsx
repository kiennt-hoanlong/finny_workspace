import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
  composePermissionCode,
  EAuditModule,
  EPermissionAction,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  companyDetailFixture,
  composeHistoryEntry,
  composeHistoryPage,
  employeeDetailFixture,
  mindraFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';
import { ToastProvider } from '@mindra-ui';

import { routes } from '../router';

import type { IRecordHistoryEntry } from '@finny/shared';

const PERMISSIONS = [EAuditModule.Fin01, EAuditModule.Fin01Hr].map((module) =>
  composePermissionCode(module, EPermissionAction.View),
);

const openTab = async () =>
  userEvent.click(await screen.findByRole('tab', { name: 'Lịch sử thay đổi' }));
const press = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));

interface IHistoryScreen {
  name: string;
  route: string;
  /** The history route of its API. */
  api: string;
  open: () => Promise<void>;
  /** Where the history is read: the page itself, or the dialog over it. */
  within: () => HTMLElement;
}

const SCREENS: IHistoryScreen[] = [
  {
    name: 'a company (Figma 823:12096)',
    route: `/system/companies/${companyDetailFixture.id}`,
    api: '*/api/backend/companies/:id/history',
    open: openTab,
    within: () => screen.getByRole('tabpanel', { name: 'Lịch sử thay đổi' }),
  },
  {
    name: 'a department (Figma 824:15244)',
    route: '/system/departments?department=d-qc',
    api: '*/api/backend/departments/:id/history',
    open: async () => press('Lịch sử thay đổi'),
    within: () => screen.getByRole('dialog'),
  },
  {
    name: 'an employee record (Figma 739:103059)',
    route: `/system/employees/${employeeDetailFixture.id}`,
    api: '*/api/backend/employees/:id/history',
    open: openTab,
    within: () => screen.getByRole('tabpanel', { name: 'Lịch sử thay đổi' }),
  },
];

/** `count` new names, the newest first, each told by its number. */
const composeChanges = (count: number): IRecordHistoryEntry[] =>
  Array.from({ length: count }, (_, index) =>
    composeHistoryEntry({
      change: ERecordHistoryChange.Updated,
      field: ERecordHistoryField.Name,
      after: `Tên ${count - index}`,
    }),
  );

/** Answers `api` page by page with `changes`, and records what it is asked for. */
const serveHistory = (api: string, changes: () => IRecordHistoryEntry[]): string[] => {
  const asked: string[] = [];
  server.use(
    http.get(api, ({ request }) => {
      const { search, searchParams } = new URL(request.url);
      asked.push(search);
      return HttpResponse.json(composeHistoryPage(changes(), Number(searchParams.get('page'))));
    }),
  );
  return asked;
};

const renderApp = (route: string) => {
  window.history.replaceState(null, '', route);
  stubViewportWidth(1440);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: mindraFixture,
        permissions: PERMISSIONS,
      }),
    ),
    http.get('*/api/backend/employees/:id', () => HttpResponse.json(employeeDetailFixture)),
    http.get('*/api/backend/employees/:id/payroll-requests', () => HttpResponse.json([])),
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
        })
      }
    >
      <I18nProvider locale="vi">
        <ToastProvider>
          <RouterProvider router={createMemoryRouter(routes, { initialEntries: [route] })} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
};

describe('the change history of a company, a department and an employee (issue BA #129)', () => {
  beforeAll(stubModalDialogs);

  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  describe.each(SCREENS)('of $name', ({ route, api, open, within: findPanel }) => {
    const panel = () => within(findPanel());
    const more = () => panel().queryByRole('button', { name: 'Xem thêm' });
    const names = () =>
      panel()
        .getAllByRole('row')
        .slice(1)
        .map((row) => within(row).getAllByRole('cell')[4]?.textContent);
    const waitForRows = async (count: number) => waitFor(() => expect(names()).toHaveLength(count));

    it('shows 20 changes without "Xem thêm"', async () => {
      const asked = serveHistory(api, () => composeChanges(20));
      renderApp(route);
      await open();

      await waitForRows(20);
      expect(more()).not.toBeInTheDocument();
      expect(asked).toEqual(['?page=1&limit=20']);
    });

    it('shows 45 changes as 20, then 40, then 45 without the button', async () => {
      const asked = serveHistory(api, () => composeChanges(45));
      renderApp(route);
      await open();

      await waitForRows(20);
      await userEvent.click(more() as HTMLElement);
      await waitForRows(40);
      await userEvent.click(more() as HTMLElement);
      await waitForRows(45);

      expect(names()).toEqual(composeChanges(45).map(({ after }) => after));
      expect(more()).not.toBeInTheDocument();
      expect(asked).toEqual([
        '?page=1&limit=20',
        '?page=2&limit=20&upTo=45-0',
        '?page=3&limit=20&upTo=45-0',
      ]);
    });

    it('goes back to the newest 20 when the days change', async () => {
      const asked = serveHistory(api, () => composeChanges(45));
      renderApp(route);
      await open();
      await waitForRows(20);
      await userEvent.click(more() as HTMLElement);
      await waitForRows(40);

      await userEvent.type(panel().getByRole('textbox', { name: 'Từ ngày' }), '05/01/2027{Enter}');

      await waitForRows(20);
      expect(asked.at(-1)).toBe('?page=1&limit=20&from=2027-01-05');
    });

    it('says that nothing changed yet, or nothing in the chosen days', async () => {
      serveHistory(api, () => []);
      renderApp(route);
      await open();
      expect(await screen.findByText('Chưa có thay đổi nào')).toBeInTheDocument();
      expect(panel().queryByRole('table')).not.toBeInTheDocument();

      await userEvent.type(panel().getByRole('textbox', { name: 'Đến ngày' }), '05/01/2027{Enter}');
      expect(
        await screen.findByText('Không có thay đổi nào trong khoảng ngày đã chọn'),
      ).toBeInTheDocument();
    });

    it('says why in its place when the history cannot be read, and reads it again on "Tải lại"', async () => {
      const asked = serveHistory(api, () => composeChanges(1));
      server.use(http.get(api, () => HttpResponse.json({}, { status: 500 }), { once: true }));
      renderApp(route);
      await open();

      await userEvent.click(await panel().findByRole('button', { name: 'Tải lại' }));

      await waitForRows(1);
      expect(asked).toHaveLength(1);
    });

    it('writes "Hệ thống" for a change nobody made by hand', async () => {
      serveHistory(api, () => composeChanges(1).map((entry) => ({ ...entry, actorName: null })));
      renderApp(route);
      await open();

      expect(await panel().findByRole('cell', { name: 'Hệ thống' })).toBeInTheDocument();
    });
  });

  describe('after a save on the page (L-004)', () => {
    /** One change, and one more once `save` went through. */
    const serveUntilSaved = (api: string) => {
      let count = 1;
      serveHistory(api, () => composeChanges(count));
      return () => {
        count = 2;
      };
    };
    const [company, department, employee] = SCREENS as [
      IHistoryScreen,
      IHistoryScreen,
      IHistoryScreen,
    ];

    it('shows the change of a company in the tab left open', async () => {
      const save = serveUntilSaved(company.api);
      server.use(
        http.post('*/api/backend/companies/:id/deactivate', () => {
          save();
          return HttpResponse.json(companyDetailFixture);
        }),
      );
      renderApp(company.route);
      await openTab();
      await screen.findByRole('cell', { name: 'Tên 1' });

      await press('Ngừng hoạt động');
      const dialog = within(screen.getByRole('dialog'));
      await waitFor(() =>
        expect(dialog.getByRole('button', { name: 'Ngừng hoạt động' })).toBeEnabled(),
      );
      await userEvent.click(dialog.getByRole('button', { name: 'Ngừng hoạt động' }));

      expect(await screen.findByRole('cell', { name: 'Tên 2' })).toBeInTheDocument();
    });

    it('shows the change of a department the next time its history opens, the row still selected', async () => {
      const save = serveUntilSaved(department.api);
      server.use(
        http.post('*/api/backend/departments/:id/deactivate', ({ params }) => {
          save();
          return HttpResponse.json({ id: params.id });
        }),
      );
      renderApp(department.route);
      await press('Lịch sử thay đổi');
      await screen.findByRole('cell', { name: 'Tên 1' });
      await press('Đóng');
      expect(screen.getByRole('row', { selected: true })).toHaveTextContent('QC');

      await press('Ngừng dùng');
      const question = within(await screen.findByRole('dialog'));
      await userEvent.click(question.getByRole('button', { name: 'Ngừng dùng' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      await press('Lịch sử thay đổi');

      expect(await screen.findByRole('cell', { name: 'Tên 2' })).toBeInTheDocument();
    });

    it('shows the change of an employee record in the tab left open', async () => {
      const save = serveUntilSaved(employee.api);
      server.use(
        http.post('*/api/backend/employees/:id/resignation', () => {
          save();
          return HttpResponse.json({ employee: employeeDetailFixture, headOf: [] });
        }),
      );
      renderApp(employee.route);
      await openTab();
      await screen.findByRole('cell', { name: 'Tên 1' });

      await press('Ghi nhận nghỉ việc');
      await userEvent.type(await screen.findByLabelText('Ngày nghỉ việc'), '20/01/2027');
      await press('Lưu');

      expect(await screen.findByRole('cell', { name: 'Tên 2' })).toBeInTheDocument();
    });
  });

  it('reads the history of an employee record only once its tab is opened, in place of the cards', async () => {
    const asked = serveHistory('*/api/backend/employees/:id/history', () => composeChanges(1));
    renderApp(`/system/employees/${employeeDetailFixture.id}`);
    await screen.findByLabelText('Số CCCD');
    expect(asked).toEqual([]);

    await openTab();
    await screen.findByRole('cell', { name: 'Tên 1' });

    expect(screen.queryByRole('tabpanel', { name: 'Thông tin chung' })).not.toBeInTheDocument();
    // jsdom reads no stylesheet: `hidden` does nothing on a flex column unless a rule says so.
    const css = readFileSync(
      path.join(import.meta.dirname, '../features/employee/components/employee.module.css'),
      'utf8',
    );
    expect(css).toMatch(/\.column\[hidden\]\s*\{\s*display:\s*none;/);
  });
});
