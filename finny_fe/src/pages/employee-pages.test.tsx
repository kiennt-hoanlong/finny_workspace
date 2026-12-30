import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EEmployeeStatus,
  EPermissionAction,
  ERecordHistoryChange,
  ERecordHistoryField,
  EResignationReminder,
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
  dayInvalidText,
  employeeDetailFixture,
  employeeFormOptionsFixture,
  employeeListRowFixture,
  expectDayRefused,
  mindraFixture,
  myProfileFixture,
  payrollApprovalFixture,
  pendingApprovalFixture,
  retypeDay,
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

  it('masks a number again on "Ẩn", and one saved over since (H109, E109, QT-21a h j)', async () => {
    const reveals: unknown[] = [];
    const saved = { ...employeeDetailFixture, citizenId: '********7890' };
    renderApp(RECORD);
    server.use(
      http.post('*/api/backend/employees/:id/reveal', async ({ request }) => {
        const { field } = (await request.json()) as { field: string };
        reveals.push(field);
        return HttpResponse.json({
          field,
          value: field === 'bankAccountNo' ? '1903456786543' : '001190012345',
        });
      }),
      http.patch('*/api/backend/employees/:id', () => HttpResponse.json(saved)),
    );
    const citizenId = await screen.findByLabelText('Số CCCD');
    const [first] = screen.getAllByRole('button', { name: 'Hiện' });
    const last = screen.getAllByRole('button', { name: 'Hiện' }).at(-1);
    if (!first || !last) throw new Error('No reveal button');
    await userEvent.click(first);
    await waitFor(() => expect(citizenId).toHaveValue('001190012345'));
    await userEvent.click(last);
    expect(await screen.findByText('1903456786543')).toBeInTheDocument();

    const [hide] = screen.getAllByRole('button', { name: 'Ẩn' });
    if (!hide) throw new Error('No hide button');
    await userEvent.click(hide);
    expect(citizenId).toHaveValue('********2345');
    expect(screen.getByText('1903456786543')).toBeInTheDocument();
    await press('Ẩn');
    expect(screen.getByText('*********6543')).toBeInTheDocument();

    await userEvent.click(first);
    await waitFor(() => expect(citizenId).toHaveValue('001190012345'));
    expect(reveals).toEqual(['citizenId', 'bankAccountNo', 'citizenId']);
    await press('Sửa');
    // The label of the form names the box of the form, not the one of the page behind it.
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByLabelText('Số CCCD')).toHaveValue('********2345');
    server.use(http.get('*/api/backend/employees/:id', () => HttpResponse.json(saved)));
    await press('Lưu');
    await screen.findByText('Đã lưu hồ sơ nhân viên NV012');
    await waitFor(() => expect(screen.getByLabelText('Số CCCD')).toHaveValue('********7890'));
  });

  it('drops a number asked for before a save that comes after it (E109)', async () => {
    renderApp(RECORD);
    let answer = (): void => undefined;
    server.use(
      http.post('*/api/backend/employees/:id/reveal', async () => {
        await new Promise<void>((resolve) => {
          answer = resolve;
        });
        return HttpResponse.json({ field: 'citizenId', value: '001190012345' });
      }),
      http.patch('*/api/backend/employees/:id', () => HttpResponse.json(employeeDetailFixture)),
    );
    await screen.findByLabelText('Số CCCD');
    const [reveal] = screen.getAllByRole('button', { name: 'Hiện' });
    if (!reveal) throw new Error('No reveal button');
    await userEvent.click(reveal);
    await press('Sửa');
    await press('Lưu');
    await screen.findByText('Đã lưu hồ sơ nhân viên NV012');

    answer();

    await waitFor(() => expect(reveal).toBeEnabled());
    expect(screen.getByLabelText('Số CCCD')).toHaveValue('********2345');
  });

  describe('"Thêm nhân viên" at a company without a department in use (TASK-1460, 2d)', () => {
    const REFUSAL =
      'Mindra chưa có phòng ban nào đang dùng. Hãy thêm phòng ban ở màn hình Phòng ban trước';
    const answerDepartments = (departments: typeof employeeFormOptionsFixture.departments) =>
      http.get('*/api/backend/employees/form-options', () =>
        HttpResponse.json({ ...employeeFormOptionsFixture, departments }),
      );

    it('says so and opens no form (R100)', async () => {
      renderApp('/system/employees', { handlers: [answerDepartments([])] });
      await press('Thêm nhân viên');

      expect(await screen.findByText(REFUSAL)).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('opens the form once a department was added meanwhile, without a reload (E110)', async () => {
      renderApp('/system/employees', { handlers: [answerDepartments([])] });
      await press('Thêm nhân viên');
      await screen.findByText(REFUSAL);
      server.use(answerDepartments(employeeFormOptionsFixture.departments));

      await press('Thêm nhân viên');

      expect(await screen.findByLabelText('Mã nhân viên')).toBeInTheDocument();
      expect(screen.queryByText(REFUSAL)).not.toBeInTheDocument();
    });

    it('answers the click at once while the list is slow, and can be left (E115)', async () => {
      renderApp('/system/employees');
      await screen.findByRole('table');
      const answers: (() => void)[] = [];
      server.use(
        http.get('*/api/backend/employees/form-options', async () => {
          await new Promise<void>((resolve) => {
            answers.push(resolve);
          });
          return HttpResponse.json(employeeFormOptionsFixture);
        }),
      );
      await press('Thêm nhân viên');
      expect(await screen.findByRole('status', { name: 'Đang tải…' })).toBeInTheDocument();

      await press('Hủy');
      answers.forEach((answer) => answer());
      await new Promise((resolve) => {
        setTimeout(resolve, 50);
      });

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('says the list could not be read instead, and lets it be read again (R109)', async () => {
      renderApp('/system/employees');
      await screen.findByRole('table');
      server.use(
        http.get('*/api/backend/employees/form-options', () =>
          HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
        ),
      );
      await press('Thêm nhân viên');

      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      expect(screen.queryByText(REFUSAL)).not.toBeInTheDocument();
    });
  });

  describe('from one record straight to another one read before (US-09 E81)', () => {
    const other = {
      ...employeeDetailFixture,
      id: '6f9a1b2c-0000-4000-8000-000000000020',
      code: 'NV020',
      fullName: 'Lê Quốc Bảo',
      citizenId: '********7788',
      payrollAccount: { ...employeeDetailFixture.payrollAccount, accountNo: '*********1122' },
    };
    const writes: string[] = [];
    const revealed: Partial<Record<string, string>> = {
      citizenId: '001190012345',
      bankAccountNo: '1903456786543',
    };

    /** NV020 is read, then NV012 is on screen: Back leads to a record that is there at once. */
    const openSecondRecord = async () => {
      writes.length = 0;
      const router = renderApp(`/system/employees/${other.id}`, {
        handlers: [
          http.get(`*/api/backend/employees/${other.id}`, () => HttpResponse.json(other)),
          http.post('*/api/backend/employees/:id/reveal', async ({ request }) => {
            const { field } = (await request.json()) as { field: string };
            return HttpResponse.json({ field, value: revealed[field] });
          }),
          http.post('*/api/backend/employees/:id/resignation', ({ params }) => {
            writes.push(String(params.id));
            return HttpResponse.json({ employee: other, headOf: [] });
          }),
          http.patch('*/api/backend/employees/:id', ({ params }) => {
            writes.push(String(params.id));
            return HttpResponse.json(other);
          }),
        ],
      });
      await screen.findByRole('heading', { level: 1, name: /NV020/ });
      await act(async () => router.navigate(RECORD));
      await screen.findByRole('heading', { level: 1, name: /NV012/ });
      return router;
    };

    const goBack = async (router: Awaited<ReturnType<typeof openSecondRecord>>): Promise<void> => {
      const isTyped = screen.queryByRole('dialog') !== null;
      await act(async () => router.navigate(-1));
      if (isTyped) await press('Vẫn rời đi');
      expect(await screen.findByRole('heading', { level: 1, name: /NV020/ })).toBeInTheDocument();
    };

    it('closes "Ghi nhận nghỉ việc": the day typed for one is never saved for the other', async () => {
      const router = await openSecondRecord();
      await press('Ghi nhận nghỉ việc');
      await userEvent.type(await screen.findByLabelText('Ngày nghỉ việc'), '20/01/2027');

      await goBack(router);

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await press('Ghi nhận nghỉ việc');
      expect(await screen.findByLabelText('Ngày nghỉ việc')).toHaveValue('');
      expect(writes).toEqual([]);
    });

    it('closes "Sửa": what was typed about one is not in the form of the other', async () => {
      const router = await openSecondRecord();
      await press('Sửa');
      const name = await screen.findByLabelText(/Chức danh/);
      await userEvent.clear(name);
      await userEvent.type(name, 'Kế toán viên');

      await goBack(router);

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.queryByDisplayValue('Kế toán viên')).not.toBeInTheDocument();
      expect(writes).toEqual([]);
    });

    it('masks the citizen id and the account number shown for one', async () => {
      const router = await openSecondRecord();
      const buttons = await screen.findAllByRole('button', { name: 'Hiện' });
      await Promise.all(buttons.map(async (button) => userEvent.click(button)));
      expect(await screen.findByDisplayValue('001190012345')).toBeInTheDocument();
      expect(await screen.findByText('1903456786543')).toBeInTheDocument();

      await goBack(router);

      expect(screen.getByLabelText('Số CCCD')).toHaveValue('********7788');
      expect(screen.queryByDisplayValue('001190012345')).not.toBeInTheDocument();
      expect(screen.queryByText('1903456786543')).not.toBeInTheDocument();
      expect(screen.getByText('*********1122')).toBeInTheDocument();
    });
  });

  it.each([
    [
      'of the linked account',
      { id: 'u-qc', email: 'qc@mindra.vn', phone: '0912 345 678' },
      '0912 345 678',
    ],
    ['empty when that account has none', { id: 'u-qc', email: 'qc@mindra.vn', phone: null }, ''],
    ['empty when no account is linked', null, ''],
  ])('shows the phone number, %s (H89, Bảng 4.8 dòng 7a)', async (_case, user, phone) => {
    renderApp(RECORD, {
      handlers: [
        http.get('*/api/backend/employees/:id', () =>
          HttpResponse.json({ ...employeeDetailFixture, user }),
        ),
      ],
    });

    const label = await screen.findByText('Số điện thoại');
    expect(label.nextElementSibling).toHaveTextContent(new RegExp(`^${phone}$`));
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

    expect(await screen.findByText(/^Đã lưu ngày nghỉ việc 20\/06\/2027/)).toBeInTheDocument();
    // Step 2 reminds before the save, not after it.
    expect(screen.queryByText(/đang là trưởng phòng/)).not.toBeInTheDocument();
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toMatchObject({ acknowledged: [EApiErrorCode.ResignationDateFar] });
    // Both name the reading the dialog opened on: the backend cannot refuse an old one otherwise.
    const { updatedAt } = employeeDetailFixture;
    expect(bodies).toEqual([
      expect.objectContaining({ updatedAt }),
      expect.objectContaining({ updatedAt }),
    ]);
  });

  describe('the questions before a resignation is saved (US-09 H140 to H142)', () => {
    const REMINDERS = [
      'Nhân viên còn khoản tạm ứng chưa trả lại pháp nhân. Nếu vẫn ghi nhận, hệ thống sẽ báo kế toán',
      'Người này đang là trưởng phòng Bộ phận Phát triển. Hãy chọn trưởng phòng mới',
      'Mindra sẽ không còn quản trị viên đang hoạt động. Hãy báo Tổng giám đốc',
      'Mindra sẽ không còn Tổng giám đốc đang hoạt động. Hãy báo quản trị viên',
    ];
    const FAR = /^Ngày nghỉ việc 15\/09\/2026 cách hôm nay hơn 90 ngày/;
    const LAST = /^Hồ sơ NV012 sẽ chuyển Đã nghỉ việc lúc 00:00 ngày 30\/12\/2026/;

    /** Asks N1c, step 2 and step 3 in turn, as the backend does, until each is accepted. */
    const answerQuestions = () => {
      const sent: string[][] = [];
      const questions = [
        { code: EApiErrorCode.ResignationDateFar, mentions: ['2026-09-15'] },
        {
          code: EApiErrorCode.ResignationReminders,
          details: [
            { code: EResignationReminder.AdvanceOutstanding, mentions: [] },
            { code: EResignationReminder.DepartmentHead, mentions: ['Bộ phận Phát triển'] },
            { code: EResignationReminder.LastAdministrator, mentions: ['Mindra'] },
            { code: EResignationReminder.LastCeo, mentions: ['Mindra'] },
          ],
        },
        { code: EApiErrorCode.ResignationTakesEffect, mentions: ['NV012', '2026-12-30'] },
      ];
      server.use(
        http.post('*/api/backend/employees/:id/resignation', async ({ request }) => {
          const { acknowledged } = (await request.json()) as { acknowledged: string[] };
          sent.push(acknowledged);
          const next = questions.find(({ code }) => !acknowledged.includes(code));
          return next
            ? HttpResponse.json(next, { status: 409 })
            : HttpResponse.json({ employee: employeeDetailFixture, headOf: [] });
        }),
      );
      return sent;
    };
    const askUntilReminded = async () => {
      await press('Ghi nhận nghỉ việc');
      await userEvent.type(await screen.findByLabelText('Ngày nghỉ việc'), '15/09/2026');
      await press('Lưu');
      expect(await screen.findByText(FAR)).toBeInTheDocument();
      expect(screen.queryByText(LAST)).not.toBeInTheDocument();
      await press('Vẫn lưu');
      await screen.findByRole('button', { name: 'Vẫn ghi nhận' });
    };

    it('shows every reminder a line each, after the far date and before the last question', async () => {
      const sent = answerQuestions();
      renderApp(RECORD);

      await askUntilReminded();
      const lines = REMINDERS.map((line) => screen.getByText(line));
      expect(lines.map((line) => line.parentElement)).toEqual(
        lines.map(() => lines[0]?.parentElement),
      );
      expect(screen.queryByText(FAR)).not.toBeInTheDocument();
      await press('Vẫn ghi nhận');
      expect(await screen.findByText(LAST)).toBeInTheDocument();
      expect(screen.queryByText(REMINDERS[0] ?? '')).not.toBeInTheDocument();
      await press('Vẫn lưu');

      expect(await screen.findByText(/^Đã lưu ngày nghỉ việc 15\/09\/2026/)).toBeInTheDocument();
      expect(sent.at(-1)).toEqual([
        EApiErrorCode.ResignationDateFar,
        EApiErrorCode.ResignationReminders,
        EApiErrorCode.ResignationTakesEffect,
      ]);
    });

    it.each([
      ['"Không"', () => press('Không')],
      ['Esc', () => userEvent.keyboard('{Escape}')],
    ])('goes back to the date by %s and sends nothing more', async (_name, goBack) => {
      const sent = answerQuestions();
      renderApp(RECORD);
      await askUntilReminded();

      await goBack();

      await waitFor(() => expect(screen.queryByText(REMINDERS[0] ?? '')).not.toBeInTheDocument());
      expect(screen.getByLabelText('Ngày nghỉ việc')).toHaveValue('15/09/2026');
      expect(screen.getByRole('button', { name: 'Hủy' })).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(sent).toHaveLength(2);
    });

    it('offers "Không" beside the last question, "Sửa lại" beside the far date alone (H142, TASK-1533)', async () => {
      const sent = answerQuestions();
      renderApp(RECORD);
      const expectChoices = async (...choices: string[]) => {
        const buttons = within(await screen.findByRole('dialog')).getAllByRole('button');
        expect(buttons.slice(-2).map((button) => button.textContent)).toEqual(choices);
      };

      await press('Ghi nhận nghỉ việc');
      await userEvent.type(await screen.findByLabelText('Ngày nghỉ việc'), '15/09/2026');
      await press('Lưu');
      await screen.findByText(FAR);
      await expectChoices('Sửa lại', 'Vẫn lưu');
      await press('Vẫn lưu');
      await screen.findByText(REMINDERS[0] ?? '');
      await expectChoices('Không', 'Vẫn ghi nhận');
      await press('Vẫn ghi nhận');
      await screen.findByText(LAST);
      await expectChoices('Không', 'Vẫn lưu');

      await press('Không');
      expect(screen.queryByText(LAST)).not.toBeInTheDocument();
      expect(screen.getByLabelText('Ngày nghỉ việc')).toHaveValue('15/09/2026');
      expect(sent).toHaveLength(3);
    });

    it('asks from the start about a date typed over the one a warning was about', async () => {
      const sent = answerQuestions();
      renderApp(RECORD);
      await askUntilReminded();

      await retypeDay(screen.getByLabelText('Ngày nghỉ việc'), '15/09/2025');
      await press('Vẫn ghi nhận');

      expect(await screen.findByText(FAR)).toBeInTheDocument();
      expect(sent.at(-1)).toEqual([]);
    });
  });

  describe('a return to work (US-09 H143, H144)', () => {
    const QUESTION = 'Cho NV012 làm việc lại từ hôm nay? Hồ sơ chuyển Đang làm việc ngay';
    const resigned = http.get('*/api/backend/employees/:id', () =>
      HttpResponse.json({
        ...employeeDetailFixture,
        status: EEmployeeStatus.Resigned,
        resignationDate: '2026-12-22',
        actions: { ...employeeDetailFixture.actions, canRehire: true },
      }),
    );
    const openWith = (bodies: { acknowledged?: string[] }[]) =>
      renderApp(RECORD, {
        handlers: [
          resigned,
          http.post('*/api/backend/employees/:id/rehire', async ({ request }) => {
            const body = (await request.json()) as { acknowledged?: string[] };
            bodies.push(body);
            return body.acknowledged?.includes(EApiErrorCode.RehireTakesEffect)
              ? HttpResponse.json(employeeDetailFixture)
              : HttpResponse.json(
                  { code: EApiErrorCode.RehireTakesEffect, mentions: ['NV012'] },
                  { status: 409 },
                );
          }),
        ],
      });

    it('from today asks first: "Không" changes nothing, "Làm việc lại" saves', async () => {
      const bodies: { acknowledged?: string[] }[] = [];
      openWith(bodies);
      await press('Làm việc lại');
      await userEvent.type(await screen.findByLabelText('Ngày làm việc lại'), '28/12/2026');
      await press('Lưu');

      const question = await screen.findByRole('dialog', { name: 'Làm việc lại' });
      expect(within(question).getByText(QUESTION)).toBeInTheDocument();
      await userEvent.click(within(question).getByRole('button', { name: 'Không' }));
      await waitFor(() => expect(screen.queryByText(QUESTION)).not.toBeInTheDocument());
      expect(screen.getByLabelText('Ngày làm việc lại')).toHaveValue('28/12/2026');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(bodies).toHaveLength(1);

      await press('Lưu');
      const again = await screen.findByRole('dialog', { name: 'Làm việc lại' });
      await userEvent.click(within(again).getByRole('button', { name: 'Làm việc lại' }));

      expect(
        await screen.findByText('Đã lưu ngày làm việc lại 28/12/2026 của NV012'),
      ).toBeInTheDocument();
      expect(bodies.map(({ acknowledged }) => acknowledged)).toEqual([
        undefined,
        undefined,
        [EApiErrorCode.RehireTakesEffect],
      ]);
      bodies.forEach((body) =>
        expect(body).toMatchObject({ updatedAt: employeeDetailFixture.updatedAt }),
      );
    });

    const BACK =
      'Đã đưa NV012 về Đang làm việc. Nếu người này vẫn nghỉ, hãy ghi nhận lại ngày nghỉ đúng';

    it.each([
      [
        'locked, the administrator told',
        true,
        true,
        `${BACK}. Tài khoản vẫn khóa, đã báo quản trị viên`,
      ],
      ['locked, no administrator told', true, false, `${BACK}. Tài khoản vẫn khóa`],
      ['not locked', false, true, BACK],
    ])(
      'of a mistaken date asks, then says what happened: %s (H146, H147)',
      async (_name, isLocked, isAdministratorTold, sentence) => {
        const sent: (string[] | undefined)[] = [];
        renderApp(RECORD, {
          handlers: [
            resigned,
            http.post('*/api/backend/employees/:id/rehire', async ({ request }) => {
              const { acknowledged } = (await request.json()) as { acknowledged?: string[] };
              sent.push(acknowledged);
              return acknowledged
                ? HttpResponse.json({
                    ...employeeDetailFixture,
                    user: { id: 'u-qc', email: 'qc@mindra.vn', phone: null, isLocked },
                    isAdministratorTold,
                  })
                : HttpResponse.json(
                    { code: EApiErrorCode.ResignationMistaken, mentions: ['NV012', '2026-12-22'] },
                    { status: 409 },
                  );
            }),
          ],
        });
        await press('Sửa ngày nghỉ ghi nhầm');
        await press('Lưu');
        const question = 'Đưa hồ sơ NV012 về Đang làm việc? Ngày nghỉ việc 22/12/2026 sẽ bị xóa';
        expect(await screen.findByText(question)).toBeInTheDocument();
        await press('Không');
        await waitFor(() => expect(screen.queryByText(question)).not.toBeInTheDocument());
        expect(sent).toHaveLength(1);
        await press('Lưu');
        await press('Đưa về');

        expect(await screen.findByText(sentence)).toBeInTheDocument();
        expect(sent).toEqual([undefined, undefined, [EApiErrorCode.ResignationMistaken]]);
      },
    );

    it.each([
      [true, 1],
      [false, 0],
    ])('says the account is locked only when it is: %s (H148)', async (isLocked, lines) => {
      renderApp(RECORD, {
        handlers: [
          http.get('*/api/backend/employees/:id', () =>
            HttpResponse.json({
              ...employeeDetailFixture,
              user: { id: 'u-qc', email: 'qc@mindra.vn', phone: null, isLocked },
              status: EEmployeeStatus.Resigned,
              resignationDate: '2026-12-22',
              actions: { ...employeeDetailFixture.actions, canRehire: true },
            }),
          ),
        ],
      });
      await press('Làm việc lại');
      await screen.findByLabelText('Ngày làm việc lại');

      expect(screen.queryAllByText(/^Tài khoản đăng nhập qc@mindra.vn đang khóa/)).toHaveLength(
        lines,
      );
    });

    it.each([
      ['Sửa ngày nghỉ ghi nhầm', 'Sửa ngày nghỉ ghi nhầm', true],
      ['Làm việc lại', 'Ghi nhận làm việc lại', false],
    ])('opened by "%s" is titled "%s"', async (button, title, isTicked) => {
      openWith([]);
      await press(button);

      const dialog = await screen.findByRole('dialog', { name: title });
      const box = within(dialog).getByRole('checkbox', { name: 'Ghi nhầm ngày nghỉ việc' });
      expect((box as HTMLInputElement).checked).toBe(isTicked);
    });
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

  it('gives each reason a line of its own, in the order of the answer (R26, H126, R126)', async () => {
    server.use(
      http.delete('*/api/backend/employees/:id', () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.FieldsRejected,
            fieldErrors: [
              { field: 'employee', code: EApiErrorCode.EmployeeHasEntries, mentions: [] },
              { field: 'employee', code: EApiErrorCode.EmployeeIsLinked, mentions: [] },
            ],
          },
          { status: 400 },
        ),
      ),
    );
    renderApp(RECORD);

    await press('Xóa');

    const entries = await screen.findByText(
      'Nhân viên đã có bút toán, phiếu, chứng từ hoặc số dư nên không xóa được. Hãy ghi nhận nghỉ việc',
    );
    const linked = screen.getByText(
      'Hồ sơ này đang nối với tài khoản người dùng. Hãy bỏ nối tài khoản trước khi xóa',
    );
    expect(entries.compareDocumentPosition(linked)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('closes the question and gives the reasons when the record is linked meanwhile (E128)', async () => {
    server.use(
      http.delete('*/api/backend/employees/:id', ({ request }) =>
        new URL(request.url).searchParams.has('acknowledged')
          ? HttpResponse.json(
              {
                code: EApiErrorCode.FieldsRejected,
                fieldErrors: [
                  { field: 'employee', code: EApiErrorCode.EmployeeIsLinked, mentions: [] },
                ],
              },
              { status: 400 },
            )
          : HttpResponse.json(
              {
                code: EApiErrorCode.EmployeeDeleteIrreversible,
                mentions: ['NV012', 'Đặng Thu Trang', 'Mindra'],
              },
              { status: 409 },
            ),
      ),
    );
    renderApp(RECORD);

    await press('Xóa');
    const dialog = await screen.findByRole('dialog');
    let readCount = 0;
    server.events.on('request:start', ({ request }) => {
      readCount += request.method === 'GET' && request.url.includes('/employees/') ? 1 : 0;
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(
      await screen.findByText(
        'Hồ sơ này đang nối với tài khoản người dùng. Hãy bỏ nối tài khoản trước khi xóa',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(readCount).toBeGreaterThan(0);
    });
    server.events.removeAllListeners();
  });

  describe('a record deleted by someone else since the page was opened (R82, MSG-CHUNG-10)', () => {
    const REMOVED_TEXT =
      'Hồ sơ nhân viên NV012 đã được Trần Thị Hoa, Nhân sự, xóa lúc 10:05 12/01/2027. Hãy tải lại trang';
    const answerRemoved = (role = 'HR') =>
      HttpResponse.json(
        {
          code: EApiErrorCode.EmployeeRemoved,
          mentions: ['NV012', 'Trần Thị Hoa', role, '2027-01-12T03:05:00.000Z'],
        },
        { status: 409 },
      );

    it('says so over "Sửa", and keeps what was typed', async () => {
      server.use(http.patch('*/api/backend/employees/:id', () => answerRemoved()));
      renderApp(RECORD);
      await press('Sửa');
      const title = await screen.findByLabelText('Chức danh');
      await userEvent.type(title, ' 2');
      await press('Lưu');

      expect(await screen.findByText(REMOVED_TEXT)).toBeInTheDocument();
      expect(title).toHaveValue(`${employeeDetailFixture.jobTitle} 2`);
    });

    it('says so when a resignation is saved', async () => {
      server.use(http.post('*/api/backend/employees/:id/resignation', () => answerRemoved()));
      renderApp(RECORD);
      await press('Ghi nhận nghỉ việc');
      await userEvent.type(await screen.findByLabelText('Ngày nghỉ việc'), '20/01/2027');
      await press('Lưu');

      expect(await screen.findByText(REMOVED_TEXT)).toBeInTheDocument();
    });

    it('says so above the page as soon as "Xóa" is refused, without a role', async () => {
      server.use(http.delete('*/api/backend/employees/:id', () => answerRemoved('')));
      renderApp(RECORD);
      await press('Xóa');

      expect(
        await screen.findByText(
          'Hồ sơ nhân viên NV012 đã được Trần Thị Hoa xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      await press('Sửa');
      expect(screen.queryByText(/xóa lúc/)).not.toBeInTheDocument();
    });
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

  it('shows every change again when the days run backwards (US-09 E88, TASK-1459)', async () => {
    renderApp(RECORD);
    const asked: string[] = [];
    server.use(
      http.get('*/api/backend/employees/:id/history', ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json(composeHistoryPage([]));
      }),
    );
    await userEvent.click(await screen.findByRole('tab', { name: 'Lịch sử thay đổi' }));
    await userEvent.type(await screen.findByLabelText('Từ ngày'), '28/12/2026{Enter}');
    await waitFor(() => expect(asked.at(-1)).toContain('from=2026-12-28'));

    await userEvent.type(screen.getByLabelText('Đến ngày'), '23/12/2026{Enter}');

    expect(
      screen.getByText('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại'),
    ).toBeInTheDocument();
    await waitFor(() => expect(asked.at(-1)).toBe('?page=1&limit=20'));
  });

  it('names every column of the history', async () => {
    const added = composeHistoryEntry({ change: ERecordHistoryChange.Created });
    renderApp(RECORD, {
      handlers: [
        http.get('*/api/backend/employees/:id/history', () =>
          HttpResponse.json(composeHistoryPage([added])),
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

      expect(await screen.findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
    });

    describe('a company without any record yet (TASK-1570)', () => {
      const answerNone = (canCreate: boolean) => ({
        handlers: [
          http.get('*/api/backend/employees/actions', () => HttpResponse.json({ canCreate })),
          http.get('*/api/backend/employees', () =>
            HttpResponse.json({
              items: [],
              meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
            }),
          ),
        ],
      });
      const findEmptyState = async (): Promise<HTMLElement> => {
        const state = (await screen.findByText('Chưa có dữ liệu')).parentElement;
        if (!state) throw new Error('No empty state');
        return state;
      };

      it('says there is no data yet, and opens "Thêm nhân viên" (H168)', async () => {
        renderApp('/system/employees', answerNone(true));

        const add = await within(await findEmptyState()).findByRole('button', {
          name: 'Thêm nhân viên',
        });
        await userEvent.click(add);
        expect(await screen.findByRole('dialog')).toBeInTheDocument();
      });

      it('offers no button to a viewer who may not add one, and says why (R163)', async () => {
        renderApp('/system/employees', answerNone(false));

        expect(await findEmptyState()).toHaveTextContent(/^Chưa có dữ liệu$/);
        expect(screen.queryByRole('button', { name: 'Thêm nhân viên' })).not.toBeInTheDocument();
        expect(
          await screen.findByText('Chỉ người giữ vai trò Nhân sự thêm, sửa được'),
        ).toBeInTheDocument();
      });

      it.each(['q=an', 'status=RESIGNED', 'isUnlinked=true', 'departmentId=d-1'])(
        'takes %s for a search or a filter (E167)',
        async (search) => {
          renderApp(`/system/employees?${search}`, answerNone(true));

          expect(await screen.findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
          expect(screen.queryByText('Chưa có dữ liệu')).not.toBeInTheDocument();
        },
      );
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

    const answerRecordWith = (code: EApiErrorCode, status: number): RequestHandler =>
      http.get('*/api/backend/employees/:id', () => HttpResponse.json({ code }, { status }));

    it('leads home and says why for a record of a company without a role (R161, TASK-1552)', async () => {
      const router = renderApp(RECORD, {
        handlers: [answerRecordWith(EApiErrorCode.PermissionDenied, 403)],
      });

      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveTextContent(
        'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
      );
      expect(router.state.location.pathname).toBe('/');
      expect(screen.queryByText('Không tìm thấy trang')).not.toBeInTheDocument();
    });

    it('says a record that does not exist is not found (R162)', async () => {
      const router = renderApp(RECORD, {
        handlers: [answerRecordWith(EApiErrorCode.NotFound, 404)],
      });

      expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(RECORD);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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
  });

  it('shows the owner their masked numbers on "Hồ sơ của tôi", without "Hiện" (H34)', async () => {
    server.use(http.get('*/api/backend/me/profile', () => HttpResponse.json(myProfileFixture)));
    renderApp('/profile');

    expect(await screen.findByText('Tại Mindra')).toBeInTheDocument();
    expect(screen.getByText('*********6543')).toBeInTheDocument();
    expect(screen.getByText('********2345')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hiện' })).not.toBeInTheDocument();
  });

  describe('a date that does not exist (US-09 R81, MSG-CHUNG-16)', () => {
    /** Every request that writes; none is answered with a success. */
    const recordWrites = () => {
      const urls: string[] = [];
      server.use(
        http.post('*/api/backend/employees/:id/:action', ({ request }) => {
          urls.push(request.url);
          return HttpResponse.json(
            { code: EApiErrorCode.ResignationDateFar, mentions: ['2027-06-20'] },
            { status: 409 },
          );
        }),
      );
      return urls;
    };

    it('is refused in "Ghi nhận nghỉ việc"; an empty box is still the backend\'s to answer', async () => {
      const urls = recordWrites();
      renderApp(RECORD);
      await press('Ghi nhận nghỉ việc');
      const box = await screen.findByLabelText('Ngày nghỉ việc');
      await retypeDay(box, '31/06/2027');
      await press('Lưu');

      await expectDayRefused(box, 'Ngày nghỉ việc', '31/06/2027');
      expect(urls).toEqual([]);
    });

    it('is refused by "Vẫn lưu" too, when typed over the date a warning was about', async () => {
      const urls = recordWrites();
      renderApp(RECORD);
      await press('Ghi nhận nghỉ việc');
      const box = await screen.findByLabelText('Ngày nghỉ việc');
      await retypeDay(box, '20/06/2027');
      await press('Lưu');
      await screen.findByRole('button', { name: 'Vẫn lưu' });
      await retypeDay(box, '31/06/2027');
      await press('Vẫn lưu');

      await expectDayRefused(box, 'Ngày nghỉ việc', '31/06/2027');
      expect(urls).toHaveLength(1);
    });

    const resigned = http.get('*/api/backend/employees/:id', () =>
      HttpResponse.json({
        ...employeeDetailFixture,
        status: EEmployeeStatus.Resigned,
        resignationDate: '2027-01-30',
        isErased: true,
        actions: { ...employeeDetailFixture.actions, canRehire: true },
      }),
    );

    it('is refused in "Làm việc lại", with the citizen id asked for at once', async () => {
      const urls = recordWrites();
      renderApp(RECORD, { handlers: [resigned] });
      await press('Làm việc lại');
      const box = await screen.findByLabelText('Ngày làm việc lại');
      await retypeDay(box, '31/06/2027');
      await press('Lưu');

      await expectDayRefused(box, 'Ngày làm việc lại', '31/06/2027');
      expect(screen.getByText(/^Hồ sơ đã bị xóa trắng số CCCD/)).toBeInTheDocument();
      expect(urls).toEqual([]);
    });

    it('does not stop "Làm việc lại" of a mistaken resignation, whose date box is gone', async () => {
      const bodies: unknown[] = [];
      renderApp(RECORD, {
        handlers: [
          resigned,
          http.post('*/api/backend/employees/:id/rehire', async ({ request }) => {
            bodies.push(await request.json());
            return HttpResponse.json(employeeDetailFixture);
          }),
        ],
      });
      await press('Làm việc lại');
      await retypeDay(await screen.findByLabelText('Ngày làm việc lại'), '31/06/2027');
      await userEvent.click(screen.getByRole('checkbox', { name: /^Ghi nhầm ngày nghỉ việc/ }));
      await press('Lưu');

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ date: null, isResignationMistaken: true });
    });

    it('US-08 E95 does not narrow the history, and is told under the box', async () => {
      const asked: string[] = [];
      renderApp(RECORD, {
        handlers: [
          http.get('*/api/backend/employees/:id/history', ({ request }) => {
            asked.push(new URL(request.url).search);
            return HttpResponse.json({
              items: [],
              meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
            });
          }),
        ],
      });
      await userEvent.click(await screen.findByRole('tab', { name: 'Lịch sử thay đổi' }));
      await retypeDay(await screen.findByLabelText('Từ ngày'), '31/06/2027');

      await expectDayRefused(screen.getByLabelText('Từ ngày'), 'Từ ngày', '31/06/2027');
      // The other end alone does not narrow while this one is wrong, and the text stays.
      await retypeDay(screen.getByLabelText('Đến ngày'), '31/01/2027');
      expect(asked).toEqual(['?page=1&limit=20']);
      expect(screen.getByLabelText('Từ ngày')).toHaveValue('31/06/2027');
      expect(screen.getByText(dayInvalidText('Từ ngày'))).toBeInTheDocument();
    });
  });
});
