import {
  composePermissionCode,
  CONFIRM_PASSWORD_HEADER,
  EAuditModule,
  EEmployeeStatus,
  EPayrollRequestHint,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  EPermissionAction,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  employeeDetailFixture,
  employeeFormOptionsFixture,
  employeeListRowFixture,
  mindraFixture,
  payrollRequestRowFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from '../router';

import type { IEmployeeDetail, IPayrollRequestRow } from '@finny/shared';

const VIEW = composePermissionCode(EAuditModule.Fin01Hr, EPermissionAction.View);
const RECORD = `/system/employees/${employeeDetailFixture.id}`;
const EMPLOYEES = '*/api/backend/employees';

const renderApp = (
  route: string,
  employee: Partial<IEmployeeDetail> = {},
  requests: IPayrollRequestRow[] = [],
) => {
  window.history.replaceState(null, '', route);
  stubViewportWidth(1440);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: mindraFixture,
        permissions: [VIEW],
      }),
    ),
    http.get(`${EMPLOYEES}/form-options`, () => HttpResponse.json(employeeFormOptionsFixture)),
    http.get(`${EMPLOYEES}/actions`, () => HttpResponse.json({ canCreate: true })),
    http.get(EMPLOYEES, () =>
      HttpResponse.json({
        items: [employeeListRowFixture],
        meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
      }),
    ),
    http.get(`${EMPLOYEES}/:id`, () =>
      HttpResponse.json({ ...employeeDetailFixture, ...employee }),
    ),
    http.get(`${EMPLOYEES}/:id/payroll-requests`, () => HttpResponse.json(requests)),
    http.get(`${EMPLOYEES}/:id/history`, () =>
      HttpResponse.json({ items: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } }),
    ),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <RouterProvider router={createMemoryRouter(routes, { initialEntries: [route] })} />
      </I18nProvider>
    </QueryClientProvider>,
  );
};

const main = async () => {
  await screen.findByRole('heading', { name: 'NV012 Đặng Thu Trang' });
  return within(screen.getByRole('main'));
};

describe('"Nhân viên" only shows the payroll account requests (UC 4.8, 2a, 2b)', () => {
  beforeAll(stubModalDialogs);

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it.each([
    [EPayrollRequestKind.Add, 'Chờ xác nhận: nhập tài khoản nhận lương'],
    [EPayrollRequestKind.Change, 'Chờ xác nhận: đổi tài khoản nhận lương'],
    [EPayrollRequestKind.Remove, 'Chờ xác nhận: bỏ tài khoản nhận lương'],
  ])(
    'says a %s request waits, with no button to send or withdraw one (H67)',
    async (kind, line) => {
      renderApp(RECORD, {
        pendingRequest: {
          id: 'req-1',
          kind,
          submittedAt: '2027-01-11T02:00:00.000Z',
          submittedBy: 'Đặng Thu Trang',
          confirmerRole: 'HR_HEAD',
        },
      });
      const page = await main();

      expect(page.getByText(line)).toBeVisible();
      expect(page.getByText(/Người xác nhận: Trưởng bộ phận nhân sự/)).toBeVisible();
      expect(page.queryByRole('button', { name: /Rút đề nghị|Đề nghị (nhập|đổi|bỏ)/ })).toBeNull();
    },
  );

  it.each([
    [
      EPayrollRequestHint.NotLinked,
      EEmployeeStatus.Active,
      'NV012 chưa nối tài khoản người dùng nên nhân viên chưa gửi được đề nghị đổi tài khoản nhận lương. Hãy thêm tài khoản người dùng cho nhân viên và nối với hồ sơ này trước',
    ],
    [
      EPayrollRequestHint.ResignedNoLogin,
      EEmployeeStatus.Resigned,
      'NV012 đã nghỉ việc và không có tài khoản đăng nhập được nên không đổi được tài khoản nhận lương',
    ],
  ])('says in grey why the owner cannot send a request (%s) (H68)', async (hint, status, text) => {
    renderApp(RECORD, { payrollRequestHint: hint, status, user: null });
    const page = await main();

    expect(page.getByText(text)).toBeVisible();
  });

  it('says nothing in grey for a record whose owner can send a request', async () => {
    renderApp(RECORD);
    const page = await main();

    expect(
      page.queryByText(/chưa nối tài khoản người dùng nên|không có tài khoản đăng nhập được/),
    ).toBeNull();
  });

  it('lists the requests with the columns of Bảng 3.8, the new names of the states and "Mở" (H66)', async () => {
    const opened: string[] = [];
    server.use(
      http.get<{ id: string }>('*/api/backend/payroll-requests/:id/document', ({ params }) => {
        opened.push(params.id);
        return new HttpResponse(new Uint8Array([37, 80, 68, 70]));
      }),
    );
    const tab = { location: { assign: vi.fn() }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    renderApp(RECORD, {}, [
      payrollRequestRowFixture,
      {
        ...payrollRequestRowFixture,
        id: 'req-0',
        status: EPayrollRequestStatus.Approved,
        decidedBy: 'Vũ Thị Hạnh',
        decidedAt: '2027-01-09T03:00:00.000Z',
        canOpenDocument: false,
      },
    ]);
    const page = await main();

    const table = within(await page.findByRole('table'));
    expect(table.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Ngày gửi',
      'Người gửi',
      'Loại',
      'Số tài khoản mới',
      'Trạng thái',
      'Người quyết định',
      'Ngày quyết định',
      'Lý do từ chối',
      'Giấy tờ ngân hàng',
    ]);
    expect(table.getByText('Chờ xác nhận')).toBeVisible();
    expect(table.getByText('Đã xác nhận')).toBeVisible();
    expect(table.getByText('09/01/2027')).toBeVisible();
    expect(table.getAllByRole('button', { name: /^Mở/ })).toHaveLength(1);
    await userEvent.click(table.getByRole('button', { name: 'Mở Giay-xac-nhan-TK.pdf' }));

    await waitFor(() => expect(tab.location.assign).toHaveBeenCalledTimes(1));
    expect(opened).toEqual(['req-1']);
  });

  it('marks the requests without a document "Thiếu tệp" and filters by it (TASK-1489, H132, E132)', async () => {
    const missing = {
      ...payrollRequestRowFixture,
      id: 'req-3',
      documentName: null,
      canOpenDocument: false,
      isMissingFile: true,
    };
    const queries: string[] = [];
    renderApp(RECORD);
    server.use(
      http.get(`${EMPLOYEES}/:id/payroll-requests`, ({ request }) => {
        const { search } = new URL(request.url);
        queries.push(search);
        if (search.includes('status')) return HttpResponse.json([]);
        return HttpResponse.json(search ? [missing] : [missing, payrollRequestRowFixture]);
      }),
    );
    const page = await main();

    const table = within(await page.findByRole('table'));
    expect(table.getAllByText('Thiếu tệp')).toHaveLength(1);
    expect(table.getAllByRole('button', { name: /^Mở/ })).toHaveLength(1);
    await userEvent.click(page.getByRole('checkbox', { name: 'Thiếu tệp' }));
    await waitFor(() =>
      expect(within(page.getByRole('table')).getAllByRole('row')).toHaveLength(2),
    );
    await userEvent.click(page.getByRole('combobox', { name: 'Trạng thái' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Trạng thái: Từ chối' }));

    expect(await page.findByText('Không tìm thấy kết quả phù hợp')).toBeVisible();
    expect(queries).toEqual(['', '?isMissingFile=true', '?status=REJECTED&isMissingFile=true']);
  });

  it('adds a record without a payroll account and without asking for the password (H69)', async () => {
    const sent: { body: unknown; password: string | null }[] = [];
    server.use(
      http.post(EMPLOYEES, async ({ request }) => {
        sent.push({
          body: await request.json(),
          password: request.headers.get(CONFIRM_PASSWORD_HEADER),
        });
        return HttpResponse.json(employeeDetailFixture, { status: 201 });
      }),
    );
    renderApp('/system/employees');
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm nhân viên' }));
    const dialog = within(await screen.findByRole('dialog'));

    expect(dialog.queryByText(/Ngân hàng|Số tài khoản|Tên chủ tài khoản|Giấy tờ/)).toBeNull();
    await userEvent.type(dialog.getByLabelText('Mã nhân viên'), 'NV099');
    await userEvent.type(dialog.getByLabelText('Họ và tên'), 'Trần Văn Nam');
    await userEvent.click(dialog.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.password).toBeNull();
    expect(sent[0]?.body).not.toHaveProperty('payrollAccount');
    expect(sent[0]?.body).not.toHaveProperty('acknowledged');
    expect(screen.queryByRole('dialog', { name: 'Xác nhận bằng mật khẩu' })).toBeNull();
  });
});
