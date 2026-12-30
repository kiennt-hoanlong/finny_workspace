import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EDepartmentStaffIssue,
  EDepartmentStatus,
  EPermissionAction,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  departmentTreeFixture,
  focusAsOpened,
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
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale={locale}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
  return queryClient;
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

/** Every change of status asked of the backend, all answered: `<id>/<path>`. */
const recordCalls = (): string[] => {
  const calls: string[] = [];
  const row = (id: unknown) => departmentTreeFixture.rows.find((candidate) => candidate.id === id);
  const answerRow = (path: string) =>
    http.post(`*/api/backend/departments/:id/${path}`, ({ params }) => {
      calls.push(`${String(params.id)}/${path}`);
      return HttpResponse.json(row(params.id));
    });
  server.use(
    http.post('*/api/backend/departments/:id/deactivate/checks', ({ params }) => {
      calls.push(`${String(params.id)}/deactivate/checks`);
      return new HttpResponse(null, { status: 204 });
    }),
    answerRow('deactivate'),
    answerRow('reactivate'),
  );
  return calls;
};

/** Presses a button of the question. */
const answer = async (name: string): Promise<void> =>
  userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name }));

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

/** MSG-CHUNG-10: what the backend answers on a department deleted since the page was opened. */
const REMOVED = {
  code: EApiErrorCode.DepartmentRemoved,
  mentions: ['QC', 'Trần Thị Hoa', 'HR', '2027-01-12T03:05:00.000Z'],
};
const REMOVED_TEXT =
  'Phòng ban QC đã được Trần Thị Hoa, Nhân sự, xóa lúc 10:05 12/01/2027. Hãy tải lại trang';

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
      await answer('Ngừng dùng');

      const employees = await screen.findByText(EMPLOYEES_LEFT);
      const head = screen.getByText(HEAD_LEFT);
      expect(employees.compareDocumentPosition(head)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(employees).not.toContainElement(head);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('US-07 H61 asks once the check passes, and stops on "Ngừng dùng"', async () => {
      const calls = recordCalls();
      renderPage('?department=d-qc');
      await findRows();

      await press('Ngừng dùng');
      const dialog = await screen.findByRole('dialog');

      expect(dialog).toHaveTextContent(
        /^Ngừng dùng phòng ban Bộ phận QC\? ?Phòng ban này sẽ không chọn được trên hồ sơ, chứng từ mớiKhôngNgừng dùng$/,
      );
      expect(calls).toEqual(['d-qc/deactivate/checks']);
      await answer('Ngừng dùng');
      expect(await screen.findByText('Đã ngừng dùng phòng ban QC')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(calls).toEqual(['d-qc/deactivate/checks', 'd-qc/deactivate']);
    });

    it('US-07 H62 changes nothing on "Không"', async () => {
      const calls = recordCalls();
      renderPage('?department=d-qc');
      await findRows();

      await press('Ngừng dùng');
      await screen.findByRole('dialog');
      await answer('Không');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(calls).toEqual(['d-qc/deactivate/checks']);
    });

    it.each([
      [
        '5a',
        { code: EApiErrorCode.DepartmentHasActiveChildren },
        'Phòng ban còn phòng ban con đang dùng. Hãy ngừng dùng các phòng ban con trước',
      ],
      ['5c', STAFF_LEFT, EMPLOYEES_LEFT],
      [
        'a stop by someone else',
        { code: EApiErrorCode.DepartmentStatusChanged },
        'Việc này vừa được người khác làm. Hãy tải lại trang',
      ],
    ])('US-07 R64 says %s at once, without asking', async (_case, body, sentence) => {
      const calls = recordCalls();
      refuse('deactivate/checks', body);
      renderPage('?department=d-qc');
      await findRows();

      await press('Ngừng dùng');

      expect(await screen.findByText(sentence)).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(calls).toEqual([]);
    });

    it('US-07 E64 asks about the department pressed, whichever row is selected since', async () => {
      const calls = recordCalls();
      let letGo = (): void => undefined;
      let checks = 0;
      server.use(
        http.post('*/api/backend/departments/:id/deactivate/checks', async () => {
          checks += 1;
          await new Promise<void>((resolve) => {
            letGo = resolve;
          });
          return new HttpResponse(null, { status: 204 });
        }),
      );
      renderPage('?department=d-qc');
      await findRows();
      await press('Ngừng dùng');
      // Pressed twice, it is checked once.
      await press('Ngừng dùng');
      expect(checks).toBe(1);
      await userEvent.click(screen.getByRole('row', { name: /^BGD / }));
      letGo();

      expect(await screen.findByRole('dialog')).toHaveTextContent('Bộ phận QC');
      await answer('Ngừng dùng');
      await screen.findByText('Đã ngừng dùng phòng ban QC');
      expect(calls).toEqual(['d-qc/deactivate']);
    });

    it('US-07 E75 changes nothing on Esc', async () => {
      const calls = recordCalls();
      renderPage('?department=d-qc');
      await findRows();
      await press('Ngừng dùng');
      fireEvent(await screen.findByRole('dialog'), new Event('cancel', { cancelable: true }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(calls).toEqual(['d-qc/deactivate/checks']);
    });

    it('US-07 E77 opens on "Không": Enter changes nothing, and the button is not a red one', async () => {
      const calls = recordCalls();
      renderPage('?department=d-qc');
      await findRows();
      await press('Ngừng dùng');
      const dialog = await screen.findByRole('dialog');
      const { className } = within(dialog).getByRole('button', { name: 'Ngừng dùng' });
      expect(className).not.toMatch(/destructive/);
      expect(focusAsOpened(dialog)).toBe(within(dialog).getByRole('button', { name: 'Không' }));

      await userEvent.keyboard('{Enter}');

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(calls).toEqual(['d-qc/deactivate/checks']);
    });

    it('US-07 E78 keeps the focus on the button during the check, to get it back from the question', async () => {
      server.use(
        http.post('*/api/backend/departments/:id/deactivate/checks', async () => delay('infinite')),
      );
      renderPage('?department=d-qc');
      await findRows();
      await press('Ngừng dùng');

      const button = screen.getByRole('button', { name: 'Ngừng dùng' });
      expect(button).toBeEnabled();
      expect(button).toHaveFocus();
      expect(button).toHaveAttribute('aria-busy', 'true');
    });

    it.each(['deactivate/checks', 'deactivate'])(
      'US-07 E79 reads the tree again when %s is refused because someone else stopped it',
      async (path) => {
        recordCalls();
        renderPage('?department=d-qc');
        await findRows();
        const stopped = departmentTreeFixture.rows.map((row) =>
          row.id === 'd-qc'
            ? {
                ...row,
                status: EDepartmentStatus.Inactive,
                actions: { ...row.actions, canDeactivate: false, canReactivate: true },
              }
            : row,
        );
        refuse(path, { code: EApiErrorCode.DepartmentStatusChanged });
        server.use(
          http.get('*/api/backend/departments', () =>
            HttpResponse.json({ canCreate: true, rows: stopped }),
          ),
        );
        await press('Ngừng dùng');
        if (path === 'deactivate') await answer('Ngừng dùng');

        expect(await screen.findByRole('button', { name: 'Dùng lại' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Ngừng dùng' })).not.toBeInTheDocument();
      },
    );

    it('US-07 E76 asks nothing when the check loses the connection, and says so', async () => {
      server.use(
        http.post('*/api/backend/departments/:id/deactivate/checks', () => HttpResponse.error()),
      );
      renderPage('?department=d-qc');
      await findRows();
      await press('Ngừng dùng');

      expect(await screen.findByText(/^Không kết nối được tới máy chủ/)).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('US-07 H63 uses a department again without asking', async () => {
      const calls = recordCalls();
      renderPage('?department=d-kd');
      await findRows();

      await press('Dùng lại');

      await screen.findByText('Đã dùng lại phòng ban KD');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(calls).toEqual(['d-kd/reactivate']);
    });

    it('US-07 H61 asks in English', async () => {
      renderPage('?department=d-qc', 'en');
      await findRows();

      await press('Stop using');

      expect(await screen.findByRole('dialog')).toHaveTextContent(
        /^Stop using department Bộ phận QC\? ?It will no longer be offered on new records and vouchersNoStop using$/,
      );
    });
  });

  it.each([
    [true, 'says the administrators were told'],
    [false, 'says no more than "Đã lưu"'],
  ])('US-07 H74 after a save, isHeadWithoutRoleReported %s, %s', async (isReported) => {
    server.use(
      http.patch('*/api/backend/departments/:id', () =>
        HttpResponse.json({
          ...departmentTreeFixture.rows[0],
          code: 'QC',
          isHeadWithoutRoleReported: isReported,
        }),
      ),
    );
    renderPage('?department=d-qc');
    await findRows();
    await press('Sửa');
    await userEvent.type(await screen.findByLabelText('Tên phòng ban'), ' 2');
    await press('Lưu');

    expect(await screen.findByText('Đã lưu phòng ban QC')).toBeInTheDocument();
    const told = screen.queryByText(
      'Người này chưa giữ vai trò Quản lý ở pháp nhân này nên phiếu của phòng ban sẽ do Tổng giám đốc duyệt. Hệ thống đã báo quản trị viên',
    );
    expect(told !== null).toBe(isReported);
  });

  it('US-07 H74 says so after an add too', async () => {
    server.use(
      http.post('*/api/backend/departments', () =>
        HttpResponse.json(
          { ...departmentTreeFixture.rows[0], code: 'UD', isHeadWithoutRoleReported: true },
          { status: 201 },
        ),
      ),
    );
    renderPage();
    await findRows();
    await press('Thêm phòng ban');
    await userEvent.type(await screen.findByLabelText('Mã phòng ban'), 'UD');
    await userEvent.type(screen.getByLabelText('Tên phòng ban'), 'Phòng Ứng dụng');
    await press('Lưu');

    expect(await screen.findByText('Đã lưu phòng ban UD')).toBeInTheDocument();
    expect(screen.getByText(/Hệ thống đã báo quản trị viên$/)).toBeInTheDocument();
  });

  describe('a department deleted by someone else since the page was opened (MSG-CHUNG-10)', () => {
    it('US-07 R72 says so as soon as "Sửa" is pressed', async () => {
      server.use(
        http.get('*/api/backend/departments/:id/form-options', () =>
          HttpResponse.json(REMOVED, { status: 409 }),
        ),
      );
      renderPage('?department=d-qc');
      await findRows();
      await press('Sửa');

      const dialog = await screen.findByRole('dialog', { name: 'Sửa phòng ban QC' });
      expect(await within(dialog).findByText(REMOVED_TEXT)).toBeInTheDocument();
      expect(within(dialog).queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
      expect(screen.getByRole('table')).toBeInTheDocument();
    });

    it('US-07 R72 says so over the form, which stays, when what it chooses from is read again', async () => {
      const queryClient = renderPage('?department=d-qc');
      await findRows();
      await press('Sửa');
      await userEvent.type(await screen.findByLabelText('Tên phòng ban'), ' 2');
      const read = vi.fn<() => void>();
      server.use(
        http.get('*/api/backend/departments/:id/form-options', () => {
          read();
          return HttpResponse.json(REMOVED, { status: 409 });
        }),
      );
      await queryClient.refetchQueries({ queryKey: ['departments', 'detail'] });

      expect(read).toHaveBeenCalled();
      expect(await screen.findByText(REMOVED_TEXT)).toBeInTheDocument();
      expect(screen.getByLabelText('Tên phòng ban')).toHaveValue('Bộ phận QC 2');
    });

    it('US-07 R72 says so when "Sửa" is pressed again, its choices read before', async () => {
      renderPage('?department=d-qc');
      await findRows();
      await press('Sửa');
      await screen.findByLabelText('Tên phòng ban');
      await press('Hủy');
      server.use(
        http.get('*/api/backend/departments/:id/form-options', () =>
          HttpResponse.json(REMOVED, { status: 409 }),
        ),
      );
      await press('Sửa');

      expect(await screen.findByText(REMOVED_TEXT)).toBeInTheDocument();
    });

    it('US-07 R72 names who and when over "Sửa phòng ban", and keeps what was typed', async () => {
      server.use(
        http.patch('*/api/backend/departments/:id', () =>
          HttpResponse.json(REMOVED, { status: 409 }),
        ),
      );
      renderPage('?department=d-qc');
      await findRows();
      await press('Sửa');
      const dialog = await screen.findByRole('dialog');
      const name = await within(dialog).findByLabelText('Tên phòng ban');
      await userEvent.type(name, ' 2');
      await press('Lưu');

      expect(await within(dialog).findByText(REMOVED_TEXT)).toBeInTheDocument();
      expect(name).toHaveValue('Bộ phận QC 2');
    });

    it.each([
      ['deactivate/checks', 'd-qc', ['Ngừng dùng']],
      ['deactivate', 'd-qc', ['Ngừng dùng', 'Ngừng dùng']],
      ['reactivate', 'd-kd', ['Dùng lại']],
    ])('US-07 R72 says so when %s is refused', async (path, id, [button = '', confirm]) => {
      refuse(path, REMOVED);
      renderPage(`?department=${id}`);
      await findRows();
      await press(button);
      if (confirm) await answer(confirm);

      expect(await screen.findByText(REMOVED_TEXT)).toBeInTheDocument();
    });

    it.each([
      ['with their role', REMOVED.mentions, REMOVED_TEXT],
      [
        'without a role here',
        ['QC', 'Trần Thị Hoa', '', '2027-01-12T03:05:00.000Z'],
        'Phòng ban QC đã được Trần Thị Hoa xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
      ],
      ['when nobody is named', [], 'Dữ liệu đã được người khác thay đổi. Hãy tải lại trang'],
    ])('US-07 R72 says so when a delete is refused, %s', async (_case, mentions, sentence) => {
      server.use(
        http.delete('*/api/backend/departments/:id', () =>
          HttpResponse.json({ ...REMOVED, mentions }, { status: 409 }),
        ),
      );
      renderPage('?department=d-kd');
      await findRows();
      await press('Xóa');
      await answer('Xóa');

      expect(await screen.findByText(sentence)).toBeInTheDocument();
    });
  });

  describe('"Sửa" on a department not in use (step 4)', () => {
    it('US-07 H64 opens only "Là Bộ phận Nhân sự", and sends the rest as it is', async () => {
      const bodies: unknown[] = [];
      const [, , inactive] = departmentTreeFixture.rows;
      if (!inactive) throw new Error('no KD in the fixture');
      // An inactive parent is on no list of the form.
      const row = {
        ...inactive,
        parentId: 'd-old',
        head: { employeeId: 'e-trang', name: 'Đặng Thu Trang' },
      };
      server.use(
        http.get('*/api/backend/departments', () =>
          HttpResponse.json({
            canCreate: true,
            rows: [
              { ...inactive, id: 'd-old', code: 'CU', name: 'Khối cũ', parentId: null, depth: 0 },
              row,
            ],
          }),
        ),
        http.patch('*/api/backend/departments/:id', async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json(row);
        }),
      );
      renderPage('?department=d-kd');
      await findRows();
      await press('Sửa');
      const dialog = await screen.findByRole('dialog', { name: 'Sửa phòng ban KD' });

      await within(dialog).findByLabelText('Tên phòng ban');
      [
        ['Pháp nhân', 'Mindra'],
        ['Mã phòng ban', 'KD'],
        ['Tên phòng ban', 'Bộ phận Kinh doanh'],
        ['Phòng ban cha', 'CU · Khối cũ'],
        ['Trưởng phòng', 'Đặng Thu Trang'],
      ].forEach(([label = '', value]) => {
        const box = within(dialog).getByLabelText(label);
        expect(box).toHaveAttribute('readonly');
        expect(box).toHaveValue(value);
      });
      await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Là Bộ phận Nhân sự' }));
      await press('Lưu');

      expect(await screen.findByText('Đã lưu phòng ban KD')).toBeInTheDocument();
      expect(bodies).toEqual([
        {
          name: 'Bộ phận Kinh doanh',
          parentId: 'd-old',
          headEmployeeId: 'e-trang',
          isHrDepartment: true,
          updatedAt: inactive.updatedAt,
        },
      ]);
    });

    it('US-07 H65 opens every field but the code of one in use', async () => {
      renderPage('?department=d-qc');
      await findRows();
      await press('Sửa');
      const dialog = await screen.findByRole('dialog');

      expect(await within(dialog).findByLabelText('Tên phòng ban')).not.toHaveAttribute('readonly');
      expect(within(dialog).getByRole('combobox', { name: 'Phòng ban cha' })).toBeEnabled();
      expect(within(dialog).getByRole('combobox', { name: 'Trưởng phòng' })).toBeEnabled();
      expect(within(dialog).getByLabelText('Mã phòng ban')).toHaveAttribute('readonly');
    });
  });

  describe('a tree without any department (Figma 824:15104)', () => {
    const answerEmpty = (canCreate: boolean): void =>
      server.use(
        http.get('*/api/backend/departments', () => HttpResponse.json({ canCreate, rows: [] })),
      );

    it.each([
      ['', 'none asked for'],
      ['?q=QC&status=INACTIVE', 'a search and a filter in the address'],
    ])('US-07 H66 names the company, and opens "Thêm phòng ban" (%s)', async (search) => {
      answerEmpty(true);
      renderPage(search);

      const state = (await screen.findByText('Mindra chưa có phòng ban nào')).parentElement;
      if (!state) throw new Error('No empty state');
      expect(state).toHaveTextContent(/^Mindra chưa có phòng ban nàoThêm phòng ban$/);
      expect(screen.getByText('Cây phòng ban của Mindra.')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
      await userEvent.click(within(state).getByRole('button', { name: 'Thêm phòng ban' }));
      expect(await screen.findByRole('dialog', { name: 'Thêm phòng ban' })).toBeInTheDocument();
    });

    it('US-07 R67 offers no button to a viewer who may not add one', async () => {
      answerEmpty(false);
      renderPage();

      const state = (await screen.findByText('Mindra chưa có phòng ban nào')).parentElement;
      expect(state).toHaveTextContent(/^Mindra chưa có phòng ban nào$/);
      expect(screen.queryByRole('button', { name: 'Thêm phòng ban' })).not.toBeInTheDocument();
    });

    it('US-07 H66 says it in English', async () => {
      answerEmpty(true);
      renderPage('', 'en');

      expect(await screen.findByText('Mindra has no departments yet')).toBeInTheDocument();
    });
  });

  describe('the search and the filter of the tree (Bảng 3.8)', () => {
    const ALL = [
      'BGDBan Giám đốcLê Quốc Bảo2Đang dùng',
      'CLBộ phận Chiến lược1Đang dùng',
      'KDBộ phận Kinh doanh0Ngừng dùng',
      'QCBộ phận QCĐặng Thu Trang2Đang dùng',
    ];
    const [BGD = '', , KD = '', QC = ''] = ALL;
    const findSearchBox = async () => screen.findByRole('searchbox', { name: 'Tìm theo mã, tên' });
    const chooseStatus = async (name: string): Promise<void> => {
      await userEvent.click(await screen.findByRole('combobox', { name: 'Trạng thái' }));
      await userEvent.click(await screen.findByRole('option', { name }));
    };
    const rowOf = (code: string) => screen.getByRole('row', { name: new RegExp(`^${code} `) });

    it('US-07 H67 shows all by default, a stopped one with its label', async () => {
      renderPage();

      expect(await findRows()).toEqual(ALL);
      expect(await findSearchBox()).toHaveValue('');
      expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveTextContent('Tất cả');
      await userEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }));
      expect(screen.getAllByRole('option').map(({ textContent }) => textContent)).toEqual([
        'Tất cả',
        'Đang dùng',
        'Ngừng dùng',
      ]);
    });

    it('US-07 H68 finds a department by name without marks, under its parents', async () => {
      renderPage();
      await userEvent.type(await findSearchBox(), 'kinh DOANH');

      await waitFor(async () => expect(await findRows()).toEqual([BGD, KD]));
      expect(new URLSearchParams(window.location.search).get('q')).toBe('kinh DOANH');
      expect(screen.getByText('1 phòng ban')).toBeInTheDocument();
      expect(rowOf('BGD')).not.toHaveClass(/dimmed/);
    });

    it('US-07 H69 shows a stopped department under its parent in use, which is dimmed', async () => {
      renderPage();
      await findRows();
      await chooseStatus('Ngừng dùng');

      await waitFor(async () => expect(await findRows()).toEqual([BGD, KD]));
      expect(rowOf('BGD')).toHaveClass(/dimmed/);
      expect(rowOf('KD')).not.toHaveClass(/dimmed/);
      // The label is the one of the filter: a dimmed parent has its status in plain words.
      expect(within(rowOf('BGD')).getByText('Đang dùng').tagName).toBe('TD');
      expect(within(rowOf('KD')).getByText('Ngừng dùng').tagName).not.toBe('TD');
      expect(new URLSearchParams(window.location.search).get('status')).toBe('INACTIVE');
      await chooseStatus('Tất cả');
      await waitFor(async () => expect(await findRows()).toEqual(ALL));
    });

    it('US-07 E65 opens the address of a search with a filter', async () => {
      renderPage('?q=qc&status=ACTIVE');

      expect(await findRows()).toEqual([BGD, QC]);
      expect(await findSearchBox()).toHaveValue('qc');
    });

    it('US-07 E66 says when nothing matches, and keeps the search at hand', async () => {
      renderPage('?q=qc&status=INACTIVE');

      expect(
        await screen.findByText('Không có dòng nào khớp điều kiện tìm, lọc'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(await findSearchBox()).toHaveValue('qc');
    });

    it('US-07 E67 shows what a search finds under a branch closed before', async () => {
      renderPage();
      await findRows();
      await press('BGD');
      expect(await findRows()).toEqual([BGD]);

      await userEvent.type(await findSearchBox(), 'qc');

      await waitFor(async () => expect(await findRows()).toEqual([BGD, QC]));
      await press('BGD');
      expect(await findRows()).toEqual([BGD]);
    });

    it('US-07 E68 offers no button for a selected row the search hides, and gives it back', async () => {
      renderPage('?department=d-qc');
      await findRows();
      expect(screen.getByRole('button', { name: 'Sửa' })).toBeInTheDocument();

      await chooseStatus('Ngừng dùng');
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument(),
      );
      await chooseStatus('Tất cả');

      expect(await screen.findByRole('button', { name: 'Sửa' })).toBeInTheDocument();
    });

    it('US-07 E69 still tells of a stop whose row leaves the filter', async () => {
      const stopped = departmentTreeFixture.rows.map((row) =>
        row.id === 'd-qc' ? { ...row, status: EDepartmentStatus.Inactive } : row,
      );
      server.use(
        http.post('*/api/backend/departments/:id/deactivate', () => {
          server.use(
            http.get('*/api/backend/departments', () =>
              HttpResponse.json({ canCreate: true, rows: stopped }),
            ),
          );
          return HttpResponse.json(stopped[3]);
        }),
      );
      renderPage('?department=d-qc&status=ACTIVE');
      await findRows();
      await press('Ngừng dùng');
      await answer('Ngừng dùng');

      expect(await screen.findByText('Đã ngừng dùng phòng ban QC')).toBeInTheDocument();
      await waitFor(async () => expect(await findRows()).not.toContain(QC));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('US-07 E80 keeps the open form when its row leaves the filter meanwhile', async () => {
      const queryClient = renderPage('?department=d-qc&status=ACTIVE');
      await findRows();
      await press('Sửa');
      await userEvent.type(await screen.findByLabelText('Tên phòng ban'), ' mới');
      server.use(
        http.get('*/api/backend/departments', () =>
          HttpResponse.json({
            canCreate: true,
            rows: departmentTreeFixture.rows.filter(({ id }) => id !== 'd-qc'),
          }),
        ),
      );
      await queryClient.invalidateQueries({ queryKey: ['departments'] });

      await waitFor(async () => expect(await findRows()).not.toContain(QC));
      expect(screen.getByLabelText('Tên phòng ban')).toHaveValue('Bộ phận QC mới');
    });

    it.each([
      ['loses the connection', () => HttpResponse.error()],
      ['fails', () => HttpResponse.json({ code: EApiErrorCode.Internal }, { status: 500 })],
      [
        'finds no department',
        () => HttpResponse.json({ code: EApiErrorCode.NotFound }, { status: 404 }),
      ],
    ])(
      'US-07 E81 keeps the form and what was typed when the save %s',
      async (_case, answerWith) => {
        renderPage('?department=d-qc');
        await findRows();
        await press('Sửa');
        await userEvent.type(await screen.findByLabelText('Tên phòng ban'), ' mới');
        server.use(
          http.all('*/api/backend/departments*', answerWith),
          http.all('*/api/backend/departments/*', answerWith),
          http.all('*/api/backend/departments/:id/form-options', answerWith),
        );
        await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

        expect(await within(screen.getByRole('dialog')).findByRole('alert')).toBeInTheDocument();
        expect(screen.getByLabelText('Tên phòng ban')).toHaveValue('Bộ phận QC mới');
        expect(screen.getByRole('table')).toBeInTheDocument();
      },
    );

    it('US-07 E82 keeps the tree when a stop loses the connection', async () => {
      renderPage('?department=d-qc');
      const rows = await findRows();
      server.use(
        http.all('*/api/backend/departments', () => HttpResponse.error()),
        http.all('*/api/backend/departments/*', () => HttpResponse.error()),
        http.all('*/api/backend/departments/:id/deactivate/checks', () => HttpResponse.error()),
      );
      await press('Ngừng dùng');

      expect(await screen.findByText(/^Không kết nối được tới máy chủ/)).toBeInTheDocument();
      expect(await findRows()).toEqual(rows);
    });

    it('US-07 E70 still tells of a save whose row leaves the search', async () => {
      const renamed = departmentTreeFixture.rows.map((row) =>
        row.id === 'd-kd' ? { ...row, name: 'Khối mới' } : row,
      );
      server.use(
        http.patch('*/api/backend/departments/:id', () => {
          server.use(
            http.get('*/api/backend/departments', () =>
              HttpResponse.json({ canCreate: true, rows: renamed }),
            ),
          );
          return HttpResponse.json(renamed[2]);
        }),
      );
      renderPage('?department=d-kd&q=kinh');
      await findRows();
      await press('Sửa');
      await screen.findByLabelText('Tên phòng ban');
      await press('Lưu');

      expect(await screen.findByText('Đã lưu phòng ban KD')).toBeInTheDocument();
      expect(
        await screen.findByText('Không có dòng nào khớp điều kiện tìm, lọc'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('the fields of "Thêm phòng ban" (step 3)', () => {
    const openForm = async (locale: TLocale = 'vi') => {
      const calls: unknown[] = [];
      server.use(
        http.post('*/api/backend/departments', async ({ request }) => {
          calls.push(await request.json());
          return HttpResponse.json(departmentTreeFixture.rows[0], { status: 201 });
        }),
      );
      renderPage('', locale);
      await findRows();
      const [button] = screen.getAllByRole('button', {
        name: locale === 'vi' ? 'Thêm phòng ban' : 'Add department',
      });
      if (!button) throw new Error('No button to add a department');
      await userEvent.click(button);
      return calls;
    };
    const errors = async (): Promise<string[]> =>
      (await screen.findAllByRole('alert')).map(({ textContent }) => textContent);
    const paste = async (label: string, text: string): Promise<HTMLElement> => {
      const box = await screen.findByLabelText(label);
      await userEvent.click(box);
      await userEvent.paste(text);
      return box;
    };
    const CODE_CHARS = 'Mã phòng ban chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại';

    it('US-07 R68 names both missing fields at once (3a)', async () => {
      const calls = await openForm();
      await screen.findByLabelText('Mã phòng ban');
      await press('Lưu');

      expect(await errors()).toEqual([
        'Chưa nhập Mã phòng ban. Hãy nhập Mã phòng ban',
        'Chưa nhập Tên phòng ban. Hãy nhập Tên phòng ban',
      ]);
      expect(calls).toEqual([]);
    });

    it.each(['Mã phòng ban', 'Tên phòng ban'])(
      'US-07 R69 names %s alone when only it is missing, or only spaces (3a)',
      async (missing) => {
        await openForm();
        const other = missing === 'Mã phòng ban' ? 'Tên phòng ban' : 'Mã phòng ban';
        await userEvent.type(await screen.findByLabelText(other), 'KT');
        await paste(missing, '  ');
        await press('Lưu');

        expect(await errors()).toEqual([`Chưa nhập ${missing}. Hãy nhập ${missing}`]);
      },
    );

    it('US-07 R70 names the code taken and the working company (3b, MSG-CHUNG-24)', async () => {
      await openForm();
      server.use(
        http.post('*/api/backend/departments', () =>
          HttpResponse.json(
            {
              code: EApiErrorCode.FieldsRejected,
              fieldErrors: [
                {
                  field: 'code',
                  code: EApiErrorCode.DepartmentCodeTaken,
                  mentions: ['Mindra', 'QC'],
                },
              ],
            },
            { status: 400 },
          ),
        ),
      );
      await userEvent.type(await screen.findByLabelText('Mã phòng ban'), 'QC');
      await userEvent.type(screen.getByLabelText('Tên phòng ban'), 'Nhóm');
      await press('Lưu');

      expect(await errors()).toEqual([
        'Mã phòng ban QC đã có ở Mindra. Hãy nhập mã phòng ban khác',
      ]);
    });

    it.each([
      ['Mã phòng ban', 30],
      ['Tên phòng ban', 200],
    ])('US-07 E71 cuts a paste too long for %s, and says so', async (label, max) => {
      await openForm();
      const box = await paste(label, 'A'.repeat(max + 1));

      expect(box).toHaveValue('A'.repeat(max));
      expect(
        await screen.findByText(
          `${label} tối đa ${max} ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại`,
        ),
      ).toBeInTheDocument();
    });

    it.each([
      ['Mã phòng ban', 30],
      ['Tên phòng ban', 200],
    ])('US-07 E72 takes a paste of the longest %s without a word', async (label, max) => {
      await openForm();

      expect(await paste(label, 'A'.repeat(max))).toHaveValue('A'.repeat(max));
      expect(screen.queryByText(/phần thừa đã bị cắt/)).not.toBeInTheDocument();
    });

    it('US-07 E73 takes no other character typed into the code', async () => {
      const calls = await openForm();
      const box = await screen.findByLabelText('Mã phòng ban');
      await userEvent.type(box, 'Kế# t-1_a.B/');
      expect(box).toHaveValue('Kt-1_a.B');

      await userEvent.type(screen.getByLabelText('Tên phòng ban'), 'Nhóm');
      await press('Lưu');
      await waitFor(() => expect(calls).toMatchObject([{ code: 'Kt-1_a.B' }]));
    });

    it('US-07 R71 marks a code pasted with other characters, and does not save it', async () => {
      const calls = await openForm();
      const box = await paste('Mã phòng ban', 'KẾ TOÁN');
      expect(box).toHaveValue('KẾ TOÁN');
      await userEvent.type(screen.getByLabelText('Tên phòng ban'), 'Nhóm');
      await press('Lưu');

      expect(await errors()).toEqual([CODE_CHARS]);
      expect(box).toBeInvalid();
      expect(calls).toEqual([]);
    });

    it('US-07 R71 words the same refusal of the backend', async () => {
      await openForm();
      server.use(
        http.post('*/api/backend/departments', () =>
          HttpResponse.json(
            {
              code: EApiErrorCode.FieldsRejected,
              fieldErrors: [
                { field: 'code', code: EApiErrorCode.DepartmentCodeInvalid, mentions: [] },
              ],
            },
            { status: 400 },
          ),
        ),
      );
      await userEvent.type(await screen.findByLabelText('Mã phòng ban'), 'KT');
      await userEvent.type(screen.getByLabelText('Tên phòng ban'), 'Nhóm');
      await press('Lưu');

      expect(await errors()).toEqual([CODE_CHARS]);
    });

    it('US-07 E74 still saves an old department whose code has other characters', async () => {
      const [first] = departmentTreeFixture.rows;
      if (!first) throw new Error('no department in the fixture');
      const old = { ...first, code: 'KẾ TOÁN' };
      const bodies: unknown[] = [];
      server.use(
        http.get('*/api/backend/departments', () =>
          HttpResponse.json({ canCreate: true, rows: [old] }),
        ),
        http.patch('*/api/backend/departments/:id', async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json(old);
        }),
      );
      renderPage('?department=d-bgd');
      await findRows();
      await press('Sửa');
      await userEvent.type(await screen.findByLabelText('Tên phòng ban'), ' mới');
      await press('Lưu');

      await waitFor(() => expect(bodies).toMatchObject([{ name: 'Ban Giám đốc mới' }]));
      expect(bodies[0]).not.toHaveProperty('code');
    });

    it('US-07 R68 R71 words them in English', async () => {
      await openForm('en');
      await paste('Department code', 'KẾ');
      await press('Save');

      expect(await errors()).toEqual([
        'Department code only takes letters without marks, digits and - _ . Enter it again',
        'Department name is missing. Enter it',
      ]);
    });
  });
});
