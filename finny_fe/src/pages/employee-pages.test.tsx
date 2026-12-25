import {
  composePermissionCode,
  CONFIRM_PASSWORD_HEADER,
  EApiErrorCode,
  EAuditModule,
  EEmployeeStatus,
  EPermissionAction,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  composeHistoryEntry,
  composeHistoryPage,
  employeeDetailFixture,
  employeeFormOptionsFixture,
  employeeListRowFixture,
  mindraFixture,
  myProfileFixture,
  payrollApprovalFixture,
  pendingApprovalFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from '../router';

import type { RequestHandler } from 'msw';

const VIEW = composePermissionCode(EAuditModule.Fin01Hr, EPermissionAction.View);
const RECORD = `/system/employees/${employeeDetailFixture.id}`;

/** `handlers` answer before the defaults below, for a test that needs another answer. */
const renderApp = (
  route: string,
  { state, handlers = [] }: { state?: unknown; handlers?: RequestHandler[] } = {},
) => {
  window.history.replaceState(null, '', route);
  stubViewportWidth(1440);
  server.use(
    ...handlers,
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: mindraFixture,
        permissions: [VIEW],
      }),
    ),
    http.get('*/api/backend/employees/form-options', () =>
      HttpResponse.json(employeeFormOptionsFixture),
    ),
    http.get('*/api/backend/employees/actions', () => HttpResponse.json({ canCreate: true })),
    http.get('*/api/backend/employees', () =>
      HttpResponse.json({
        items: [employeeListRowFixture],
        meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
      }),
    ),
    http.get('*/api/backend/employees/:id', () => HttpResponse.json(employeeDetailFixture)),
    http.get('*/api/backend/employees/:id/payroll-requests', () => HttpResponse.json([])),
    http.get('*/api/backend/employees/:id/history', () =>
      HttpResponse.json(composeHistoryPage([])),
    ),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const [pathname = route, search = ''] = route.split('?');
  const router = createMemoryRouter(routes, {
    initialEntries: [{ pathname, search: search ? `?${search}` : '', state }],
  });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
};

const press = async (name: string): Promise<void> =>
  userEvent.click(await screen.findByRole('button', { name }));

describe('employee pages (FIN-01 UC 4.8)', () => {
  beforeAll(stubModalDialogs);

  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('lists the records with the columns of Bảng 3.8 and offers HR to add one (H01)', async () => {
    renderApp('/system/employees');

    const table = await screen.findByRole('table');
    expect(within(table).getByRole('link', { name: 'Đặng Thu Trang' })).toHaveAttribute(
      'href',
      RECORD,
    );
    expect(within(table).getByText('qc@mindra.vn')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thêm nhân viên' })).toBeInTheDocument();
  });

  it('narrows the list by each filter of Bảng 3.8, back to page 1 (H50)', async () => {
    renderApp('/system/employees?page=2');
    const asked: URLSearchParams[] = [];
    server.use(
      http.get('*/api/backend/employees', ({ request }) => {
        asked.push(new URL(request.url).searchParams);
        return HttpResponse.json({
          items: [employeeListRowFixture],
          meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
        });
      }),
    );
    const lastAsked = () => asked.at(-1);

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Có ngày nghỉ việc' }));
    await waitFor(() => expect(lastAsked()?.get('hasResignationDate')).toBe('true'));
    expect(lastAsked()?.get('page')).toBe('1');

    await userEvent.click(screen.getByRole('checkbox', { name: 'Chưa nối tài khoản' }));
    await waitFor(() => expect(lastAsked()?.get('isUnlinked')).toBe('true'));

    await userEvent.click(screen.getByRole('checkbox', { name: 'Thiếu số CCCD' }));
    await waitFor(() => expect(lastAsked()?.get('isMissingCitizenId')).toBe('true'));

    await userEvent.click(screen.getByRole('checkbox', { name: 'Có ngày nghỉ việc' }));
    await waitFor(() => expect(lastAsked()?.has('hasResignationDate')).toBe(false));
  });

  it('shows the numbers masked, and the full one after "Hiện" (H02, H03)', async () => {
    server.use(
      http.post('*/api/backend/employees/:id/reveal', () =>
        HttpResponse.json({ field: 'citizenId', value: '001190012345' }),
      ),
    );
    renderApp(RECORD);

    const field = await screen.findByLabelText('Số CCCD');
    expect(field).toHaveValue('********2345');
    const [reveal] = screen.getAllByRole('button', { name: 'Hiện' });
    if (!reveal) throw new Error('No reveal button');
    await userEvent.click(reveal);

    await waitFor(() => expect(field).toHaveValue('001190012345'));
  });

  it('asks before a resignation date far from today, then saves it acknowledged (E08)', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post('*/api/backend/employees/:id/resignation', async ({ request }) => {
        const body = (await request.json()) as { acknowledged: string[] };
        bodies.push(body);
        return body.acknowledged.length === 0
          ? HttpResponse.json(
              { code: EApiErrorCode.ResignationDateFar, mentions: ['2027-06-20'] },
              { status: 409 },
            )
          : HttpResponse.json({ employee: employeeDetailFixture, headOf: ['Bộ phận QC'] });
      }),
    );
    renderApp(RECORD);

    await press('Ghi nhận nghỉ việc');
    await userEvent.type(await screen.findByLabelText('Ngày nghỉ việc'), '20/06/2027');
    await press('Lưu');
    expect(
      await screen.findByText(
        'Ngày nghỉ việc 20/06/2027 cách hôm nay hơn 90 ngày. Hãy kiểm tra lại trước khi lưu',
      ),
    ).toBeInTheDocument();
    await press('Vẫn lưu');

    expect(
      await screen.findByText(/Người này đang là trưởng phòng Bộ phận QC/),
    ).toBeInTheDocument();
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toMatchObject({ acknowledged: [EApiErrorCode.ResignationDateFar] });
  });

  it('shows every reason a record cannot be deleted above the page (R27, X1b)', async () => {
    server.use(
      http.delete('*/api/backend/employees/:id', () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.FieldsRejected,
            fieldErrors: [
              { field: 'employee', code: EApiErrorCode.EmployeeHasPayrollAccount, mentions: [] },
            ],
          },
          { status: 400 },
        ),
      ),
    );
    renderApp(RECORD);

    await press('Xóa');

    expect(
      await screen.findByText(
        'Hồ sơ đã có tài khoản nhận lương nên không xóa được. Hãy ghi nhận nghỉ việc',
      ),
    ).toBeInTheDocument();
  });

  it('shows the history in its card, the numbers as masked by the backend (Figma 739:103059)', async () => {
    const changes = [
      composeHistoryEntry({ change: ERecordHistoryChange.Resigned }),
      composeHistoryEntry({
        change: ERecordHistoryChange.Updated,
        field: ERecordHistoryField.CitizenId,
        before: '********1111',
        after: '********2345',
      }),
    ];
    renderApp(RECORD, {
      handlers: [
        http.get('*/api/backend/employees/:id/history', () =>
          HttpResponse.json(composeHistoryPage(changes)),
        ),
      ],
    });
    await userEvent.click(await screen.findByRole('tab', { name: 'Lịch sử thay đổi' }));

    const history = await screen.findByRole('region', { name: 'Lịch sử thay đổi' });
    const [header, resigned, citizenId] = await within(history).findAllByRole('row');
    expect(history).toHaveTextContent('2 mốc, mới nhất ở trên');
    expect(header).toHaveTextContent('Thời điểmNgười thao tácViệcTrướcSau');
    expect(resigned).toHaveTextContent(/Quản trị viênChuyển Đã nghỉ việc$/);
    expect(citizenId).toHaveTextContent(/Số CCCD\*{8}1111\*{8}2345$/);
  });

  it('narrows the history to the days chosen (Figma 739:103059)', async () => {
    renderApp(RECORD);
    const asked: string[] = [];
    server.use(
      http.get('*/api/backend/employees/:id/history', ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json(composeHistoryPage([]));
      }),
    );

    await userEvent.click(await screen.findByRole('tab', { name: 'Lịch sử thay đổi' }));
    await userEvent.type(await screen.findByLabelText('Từ ngày'), '05/01/2027{Enter}');

    await waitFor(() => {
      expect(asked.some((search) => search.includes('from=2027-01-05'))).toBe(true);
    });
  });

  it('names every column of the history', async () => {
    renderApp(RECORD, {
      handlers: [
        http.get('*/api/backend/employees/:id/history', () =>
          HttpResponse.json({
            items: [
              {
                id: 'history-1',
                occurredAt: '2026-12-26T03:00:00.000Z',
                actorName: 'Kế toán trưởng',
                change: 'CREATED',
                field: null,
                before: null,
                after: null,
                parentName: null,
                followedCode: null,
              },
            ],
            meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
          }),
        ),
      ],
    });
    await userEvent.click(await screen.findByRole('tab', { name: 'Lịch sử thay đổi' }));
    await screen.findByText('Thêm hồ sơ');

    const headers = screen.getAllByRole('columnheader').map(({ textContent }) => textContent);
    expect(headers).toEqual(
      expect.arrayContaining(['Thời điểm', 'Người thao tác', 'Việc', 'Trước', 'Sau']),
    );
  });

  describe('release 2026-12-11 fixes', () => {
    it('shows the resignation date column of Bảng 3.8 (H01)', async () => {
      renderApp('/system/employees', {
        handlers: [
          http.get('*/api/backend/employees', () =>
            HttpResponse.json({
              items: [{ ...employeeListRowFixture, resignationDate: '2027-01-20' }],
              meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
            }),
          ),
        ],
      });
      const table = await screen.findByRole('table');

      expect(
        within(table).getByRole('columnheader', { name: 'Ngày nghỉ việc' }),
      ).toBeInTheDocument();
      expect(within(table).getByText('20/01/2027')).toBeInTheDocument();
    });

    it('says no row matches when the search or the filters find nothing (E31)', async () => {
      renderApp('/system/employees');
      server.use(
        http.get('*/api/backend/employees', () => HttpResponse.json(composeHistoryPage([]))),
      );
      await userEvent.type(await screen.findByRole('searchbox'), 'không ai');

      expect(
        await screen.findByText('Không có dòng nào khớp điều kiện tìm, lọc'),
      ).toBeInTheDocument();
    });

    it('shows the sentence of Bảng 3.6 on the record just added (H04)', async () => {
      server.use(
        http.post('*/api/backend/employees', () =>
          HttpResponse.json(employeeDetailFixture, { status: 201 }),
        ),
      );
      const router = renderApp('/system/employees');
      await press('Thêm nhân viên');
      await press('Lưu');

      expect(await screen.findByText('Đã thêm hồ sơ nhân viên NV012')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(RECORD);
    });

    it('goes to the prior leaver just added, once: Back and Forward add nothing (US-09 H53, E54)', async () => {
      let adds = 0;
      server.use(
        http.post('*/api/backend/employees/prior-leavers', () => {
          adds += 1;
          return HttpResponse.json(employeeDetailFixture, { status: 201 });
        }),
      );
      const router = renderApp('/system/employees');
      await press('Thêm nhân viên');
      await userEvent.click(
        await screen.findByRole('checkbox', { name: 'Đã nghỉ trước 01/01/2027' }),
      );
      await press('Lưu');
      expect(await screen.findByText('Đã thêm hồ sơ nhân viên NV012')).toBeInTheDocument();

      await act(async () => router.navigate(-1));
      expect(await screen.findByRole('button', { name: 'Thêm nhân viên' })).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await act(async () => router.navigate(1));

      expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(adds).toBe(1);
    });

    it('ignores a notice of another shape in the history state', async () => {
      renderApp(RECORD, { state: { notice: 42 } });

      expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(screen.queryByText('42')).not.toBeInTheDocument();
    });

    it('asks before deleting, then goes back to the list with Bảng 3.6 (H32, X1)', async () => {
      const router = renderApp(RECORD, {
        handlers: [
          http.delete('*/api/backend/employees/:id', ({ request }) =>
            new URL(request.url).searchParams.has('acknowledged')
              ? new HttpResponse(null, { status: 204 })
              : HttpResponse.json(
                  {
                    code: EApiErrorCode.EmployeeDeleteIrreversible,
                    mentions: ['NV012', 'Đặng Thu Trang', 'Mindra'],
                  },
                  { status: 409 },
                ),
          ),
        ],
      });
      await press('Xóa');
      const dialog = await screen.findByRole('dialog');

      expect(
        within(dialog).queryByText('Đã có lỗi xảy ra. Vui lòng thử lại.'),
      ).not.toBeInTheDocument();
      server.use(
        http.get('*/api/backend/employees/:id', () =>
          HttpResponse.json({ code: EApiErrorCode.NotFound }, { status: 404 }),
        ),
      );
      await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

      expect(await screen.findByText('Đã xóa hồ sơ nhân viên NV012')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/system/employees');
    });

    it('says why an erased record needs its citizen id again to work again (R56, L1c)', async () => {
      renderApp(RECORD, {
        handlers: [
          http.get('*/api/backend/employees/:id', () =>
            HttpResponse.json({
              ...employeeDetailFixture,
              status: EEmployeeStatus.Resigned,
              resignationDate: '2015-11-30',
              isErased: true,
              actions: { ...employeeDetailFixture.actions, canRehire: true },
            }),
          ),
          http.post('*/api/backend/employees/:id/rehire', () =>
            HttpResponse.json(
              {
                code: EApiErrorCode.FieldsRejected,
                fieldErrors: [
                  { field: 'date', code: EApiErrorCode.FieldRequired, mentions: [] },
                  { field: 'citizenId', code: EApiErrorCode.FieldRequired, mentions: [] },
                ],
              },
              { status: 400 },
            ),
          ),
        ],
      });
      await press('Làm việc lại');
      await press('Lưu');

      expect(
        await screen.findByText(
          'Hồ sơ đã bị xóa trắng số CCCD. Hãy nhập lại số CCCD trước khi cho làm việc lại',
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Chưa nhập Ngày làm việc lại. Hãy nhập Ngày làm việc lại'),
      ).toBeInTheDocument();
    });

    it('fills the name from the account chosen, read only (H05)', async () => {
      renderApp('/system/employees');
      await press('Thêm nhân viên');
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(within(dialog).getByRole('combobox', { name: 'Tài khoản người dùng' }));
      await userEvent.click(
        await screen.findByRole('option', { name: 'Đặng Thu Trang · qc@mindra.vn' }),
      );

      const name = within(dialog).getByLabelText('Họ và tên');
      expect(name).toHaveValue('Đặng Thu Trang');
      expect(name).toHaveAttribute('readonly');
    });

    it('names the department field when it is left empty (R04)', async () => {
      server.use(
        http.post('*/api/backend/employees', () =>
          HttpResponse.json(
            {
              code: EApiErrorCode.FieldsRejected,
              fieldErrors: [
                { field: 'departmentId', code: EApiErrorCode.FieldRequired, mentions: [] },
              ],
            },
            { status: 400 },
          ),
        ),
      );
      renderApp('/system/employees');
      await press('Thêm nhân viên');
      await press('Lưu');

      expect(
        await screen.findByText('Chưa nhập Phòng ban. Hãy nhập Phòng ban'),
      ).toBeInTheDocument();
    });

    it('tells someone without HR that only HR adds and edits (R01)', async () => {
      const readOnly = Object.fromEntries(
        Object.keys(employeeDetailFixture.actions).map((key) => [key, false]),
      );
      renderApp(RECORD, {
        handlers: [
          http.get('*/api/backend/employees/:id', () =>
            HttpResponse.json({ ...employeeDetailFixture, actions: readOnly }),
          ),
        ],
      });

      expect(
        await screen.findByText('Chỉ người giữ vai trò Nhân sự thêm, sửa được'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
    });

    it.each([
      [
        'says the password is wrong',
        403,
        { code: EApiErrorCode.PasswordConfirmationWrong },
        'Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn',
      ],
      [
        'names the wrong passwords on the one that starts the lock',
        429,
        { code: EApiErrorCode.LoginLockStarted, retryAfterSeconds: 600, failedAttempts: 5 },
        /^Bạn đã nhập sai 5 lần\. Tài khoản bị khóa tạm đến \d{2}:\d{2}\. Hãy thử lại sau$/,
      ],
      [
        'only says until when on a try made during the lock',
        429,
        { code: EApiErrorCode.LoginLocked, retryAfterSeconds: 600 },
        /^Tài khoản đang bị khóa tạm đến \d{2}:\d{2}\. Hãy thử lại sau$/,
      ],
    ])('%s when the approval refuses it (R20)', async (_case, status, body, text) => {
      server.use(
        http.get('*/api/backend/payroll-requests/pending-for-me', () =>
          HttpResponse.json([pendingApprovalFixture]),
        ),
        http.get('*/api/backend/payroll-requests/:id', () =>
          HttpResponse.json(payrollApprovalFixture),
        ),
        http.post('*/api/backend/payroll-requests/:id/approve', () =>
          HttpResponse.json(body, { status }),
        ),
      );
      renderApp('/system/payroll-approvals');
      await press('NV012 Đặng Thu Trang');
      await userEvent.type(await screen.findByLabelText('Mật khẩu của bạn'), 'Sai1');
      await press('Duyệt');

      expect(await screen.findByText(text)).toBeInTheDocument();
    });
  });

  describe('"Đề nghị chờ tôi duyệt"', () => {
    const answerPending = () =>
      server.use(
        http.get('*/api/backend/payroll-requests/pending-for-me', () =>
          HttpResponse.json([pendingApprovalFixture]),
        ),
        http.get('*/api/backend/payroll-requests/:id', () =>
          HttpResponse.json(payrollApprovalFixture),
        ),
      );

    it('opens the dialog of a row, with the new number in full (H18)', async () => {
      answerPending();
      renderApp('/system/payroll-approvals');

      await press('NV012 Đặng Thu Trang');

      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText('1903456789012')).toBeInTheDocument();
      expect(within(dialog).getByText('*********6543')).toBeInTheDocument();
    });

    it('wants a reason to reject (R18, D3a)', async () => {
      answerPending();
      renderApp('/system/payroll-approvals');

      await press('NV012 Đặng Thu Trang');
      await press('Từ chối');

      expect(
        await screen.findByText('Chưa nhập lý do từ chối. Hãy nhập lý do'),
      ).toBeInTheDocument();
    });

    it('approves with the password typed in the dialog (H20)', async () => {
      answerPending();
      let header: string | null = null;
      server.use(
        http.post('*/api/backend/payroll-requests/:id/approve', ({ request }) => {
          header = request.headers.get(CONFIRM_PASSWORD_HEADER);
          return new HttpResponse(null, { status: 204 });
        }),
      );
      renderApp('/system/payroll-approvals');

      await press('NV012 Đặng Thu Trang');
      await userEvent.type(await screen.findByLabelText('Mật khẩu của bạn'), 'Passw0rd!');
      await press('Duyệt');

      expect(
        await screen.findByText('Đã duyệt đề nghị đổi tài khoản nhận lương của NV012'),
      ).toBeInTheDocument();
      expect(header).not.toBeNull();
    });
  });

  it('shows the owner their masked numbers on "Hồ sơ của tôi", without "Hiện" (H34)', async () => {
    server.use(http.get('*/api/backend/me/profile', () => HttpResponse.json(myProfileFixture)));
    renderApp('/profile');

    expect(await screen.findByText('Tại Mindra')).toBeInTheDocument();
    expect(screen.getByText('*********6543')).toBeInTheDocument();
    expect(screen.getByText('********2345')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hiện' })).not.toBeInTheDocument();
  });
});
