import {
  composePermissionCode,
  CONFIRM_PASSWORD_HEADER,
  EApiErrorCode,
  EAuditModule,
  ECatalogStatus,
  ECatalogStatusFilter,
  EManualControlLevel,
  EPermissionAction,
  ERegulationTopic,
} from '@finny/shared';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { accountKeys } from '@/features/account';
import { I18nProvider } from '@/i18n';
import { setSessionUserReader } from '@/lib';
import {
  findToast,
  hoanLongFixture,
  makeAccount,
  mindraFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
} from '@/test-utils';
import { buttonVariants, ToastProvider } from '@mindra-ui';

import { routes } from '../router';

import type { EPermissionAction as TAction, IAccountView, IWorkingCompany } from '@finny/shared';
import type { Sheet } from 'write-excel-file/browser';

const writer = vi.hoisted(() => {
  const toFile = vi.fn<(fileName: string) => Promise<void>>(() => Promise.resolve());
  const writeXlsxFile = vi.fn<(sheets: Sheet<Blob>[]) => { toFile: typeof toFile }>(() => ({
    toFile,
  }));
  return { toFile, writeXlsxFile };
});

vi.mock('write-excel-file/browser', () => ({ default: writer.writeXlsxFile }));

const { View, Create, Update, Delete, Export, ChangePolicy } = EPermissionAction;
const ALL = [View, Create, Update, Delete, Export, ChangePolicy];
const ROUTE = '/catalogs/accounts';

const CHART: IAccountView[] = [
  makeAccount({
    id: 'a-641',
    code: '641',
    name: 'Chi phí bán hàng',
    parentId: null,
    level: 1,
    isPostable: false,
  }),
  makeAccount(),
  makeAccount({
    id: 'a-13881',
    code: '13881',
    name: 'Phải thu riêng',
    parentId: null,
    level: 1,
    isOwn: true,
  }),
];

const cells = (actions: TAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin02, action));

interface IRenderOptions {
  actions?: TAction[];
  /** The cells held at Hoàn Long, those of `actions` unless told; `null`: not sent (E49). */
  rootActions?: TAction[] | null;
  company?: IWorkingCompany;
  isAdministrator?: boolean;
  chart?: IAccountView[];
  route?: string;
}

const renderAccounts = ({
  actions = ALL,
  rootActions = actions,
  company = hoanLongFixture,
  isAdministrator = false,
  chart = CHART,
  route = ROUTE,
}: IRenderOptions = {}) => {
  window.history.replaceState(null, '', route);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: company,
        permissions: cells(actions),
        rootPermissions: rootActions === null ? undefined : cells(rootActions),
        isAdministrator,
      }),
    ),
    http.get('*/api/backend/accounts', () => HttpResponse.json(chart)),
    http.get('*/api/backend/accounts/:id', ({ params }) => {
      const parent = [...chart, ...CHART].find(({ id }) => id === params.id);
      return parent ? HttpResponse.json(parent) : new HttpResponse(null, { status: 404 });
    }),
    http.get('*/api/backend/accounts/:id/history', () =>
      HttpResponse.json({ items: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } }),
    ),
    http.get('*/api/backend/accounts/:id/control-raise', () =>
      HttpResponse.json({ codes: [], otherCompanyCount: 0 }),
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
  return Object.assign(router, { queryClient });
};

/**
 * The browser removes the detail of an account that leaves the tree before the write answers:
 * here the tree is read again while the write is held, then the write is let through.
 */
const gate = () => {
  let open = (): void => undefined;
  const passed = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { passed, open };
};

const leaveTree = async (queryClient: QueryClient) => {
  await queryClient.invalidateQueries({ queryKey: accountKeys.all });
  await waitFor(() =>
    expect(screen.queryByRole('region', { name: 'Chi tiết tài khoản' })).not.toBeInTheDocument(),
  );
};

const select = async (code: string) => {
  await userEvent.click(await screen.findByRole('row', { name: new RegExp(`^${code}(?!\\d)`) }));
  return screen.findByRole('region', { name: 'Chi tiết tài khoản' });
};

const PASSWORD_DIALOG = 'Xác nhận bằng mật khẩu';
const CONTROL_LEVEL_PASSWORD =
  'Đổi mức kiểm soát lập tay cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn';

/** Opens "Sửa" of 6417 and picks a control level. */
const pickLevel = async (level: string) => {
  const detail = await select('6417');
  await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
  const form = await screen.findByRole('dialog', { name: 'Sửa tài khoản 6417' });
  await userEvent.click(within(form).getByRole('combobox', { name: 'Mức kiểm soát lập tay' }));
  await userEvent.click(await screen.findByRole('option', { name: level }));
  return form;
};

const UNLOCK_PASSWORD = 'Bỏ khóa ghi sổ cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn';
const GROUND = {
  id: '6f1c2a34-0000-4000-8000-00000000000a',
  documentNo: '01/2027/QC-HL',
  topic: ERegulationTopic.Account,
  isMissingFile: false,
};

/** Opens "Sửa" of 6417, lifts its posting lock and picks the ground. */
const openUnlockForm = async (): Promise<HTMLElement> => {
  const detail = await select('6417');
  await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
  const form = await screen.findByRole('dialog');
  await userEvent.click(within(form).getByRole('switch', { name: 'Khóa ghi sổ' }));
  await userEvent.click(
    await within(form).findByRole('combobox', { name: 'Quy chế làm căn cứ bỏ khóa ghi sổ' }),
  );
  await userEvent.click(await screen.findByRole('option', { name: /01\/2027\/QC-HL/ }));
  return form;
};

/** Types the caller's password in the dialog of mục 2.3 dòng 13 and confirms. */
const confirmPassword = async (password = 'password123') => {
  const dialog = await screen.findByRole('dialog', { name: PASSWORD_DIALOG });
  await userEvent.clear(within(dialog).getByLabelText('Mật khẩu hiện tại'));
  await userEvent.type(within(dialog).getByLabelText('Mật khẩu hiện tại'), password);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận' }));
  return dialog;
};

describe('Hệ thống tài khoản (FIN-02 UC 4.1, 4.2)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('the tree', () => {
    it('H01 shows the chart, "Riêng" on own accounts', async () => {
      renderAccounts();

      const own = await screen.findByRole('row', { name: /^13881 / });

      expect(within(own).getByText('Riêng')).toBeInTheDocument();
      expect(screen.getByRole('row', { name: /^641 / })).toHaveTextContent('Không');
    });

    it('R32 says the connection was lost, and "Tải lại" reads the chart again', async () => {
      renderAccounts();
      let isLost = true;
      server.use(
        http.get('*/api/backend/accounts', () =>
          isLost ? HttpResponse.error() : HttpResponse.json(CHART),
        ),
      );

      expect(
        await screen.findByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại'),
      ).toBeInTheDocument();
      isLost = false;
      await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

      expect(await screen.findByRole('row', { name: /^6417/ })).toBeInTheDocument();
    });

    it('R33 keeps "Đã có lỗi xảy ra" with the request id for a failure of the server', async () => {
      renderAccounts();
      server.use(
        http.get('*/api/backend/accounts', () =>
          HttpResponse.json(
            { code: EApiErrorCode.Internal, message: 'x', requestId: 'req-9' },
            { status: 500 },
          ),
        ),
      );

      expect(await screen.findByText('Đã có lỗi xảy ra')).toBeInTheDocument();
      expect(screen.getByText('Mã yêu cầu: req-9')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
      expect(screen.queryByText(/^Không kết nối được/)).not.toBeInTheDocument();
    });

    it('E04 says so when nothing matches', async () => {
      renderAccounts({ chart: [] });

      expect(
        await screen.findByText('Không tìm thấy tài khoản phù hợp. Hãy đổi từ khóa hoặc bộ lọc'),
      ).toBeInTheDocument();
    });

    it('R01 refuses without View of FIN-02', async () => {
      renderAccounts({ actions: [] });

      expect(
        await screen.findByText('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'),
      ).toBeInTheDocument();
    });

    it('R02 refuses the administrator role with its own sentence', async () => {
      renderAccounts({ actions: [], isAdministrator: true });

      expect(
        await screen.findByText(
          'Vai trò Quản trị không xem, không sửa số liệu kế toán. Hãy nhờ Kế toán trưởng nếu cần số liệu',
        ),
      ).toBeInTheDocument();
    });

    it('R03 offers no button to whoever may only view', async () => {
      renderAccounts({ actions: [View] });

      const detail = await select('6417');

      expect(within(detail).queryAllByRole('button')).toHaveLength(0);
      expect(screen.queryByRole('button', { name: 'Xuất ra Excel' })).not.toBeInTheDocument();
    });

    it('R12 an inactive company is shown, with no button to write', async () => {
      renderAccounts({ company: { ...hoanLongFixture, isActive: false } });

      const detail = await select('6417');

      expect(screen.getAllByText('Đang ngừng hoạt động').length).toBeGreaterThan(0);
      expect(within(detail).queryAllByRole('button')).toHaveLength(0);
    });
  });

  describe('adding a child', () => {
    it('H06 fills the form from the parent and adds the child', async () => {
      const added = makeAccount({ id: 'a-64171', code: '64171', parentId: 'a-6417', level: 3 });
      let body: unknown;
      server.use(
        http.post('*/api/backend/accounts', async ({ request }) => {
          body = await request.json();
          return HttpResponse.json(added, { status: 201 });
        }),
      );
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Thêm tài khoản con' }));
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByLabelText('Cấp')).toHaveValue('3');
      await userEvent.type(within(dialog).getByLabelText('Số hiệu tài khoản'), '1');
      await userEvent.type(within(dialog).getByLabelText('Tên tài khoản'), 'Phí sàn');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      await findToast('Đã thêm tài khoản 64171');
      expect(body).toMatchObject({
        scope: 'COMPANY',
        parentId: 'a-6417',
        code: '64171',
        name: 'Phí sàn',
        requiresDepartment: true,
      });
      expect(body).not.toHaveProperty('manualControlLevel');
    });

    it('R05 marks an empty name and sends nothing', async () => {
      const posted = vi.fn();
      server.use(http.post('*/api/backend/accounts', posted));
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Thêm tài khoản con' }));
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      expect(
        await within(dialog).findByText('Chưa nhập Tên tài khoản. Hãy nhập Tên tài khoản'),
      ).toBeInTheDocument();
      expect(posted).not.toHaveBeenCalled();
    });

    it('R07, R27 shows the sentence of 4b under the code', async () => {
      server.use(
        http.post('*/api/backend/accounts', () =>
          HttpResponse.json(
            { code: EApiErrorCode.AccountCodeTaken, mentions: ['64171'] },
            { status: 409 },
          ),
        ),
      );
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Thêm tài khoản con' }));
      const dialog = await screen.findByRole('dialog');
      await userEvent.type(within(dialog).getByLabelText('Số hiệu tài khoản'), '1');
      await userEvent.type(within(dialog).getByLabelText('Tên tài khoản'), 'Phí sàn');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      expect(
        await within(dialog).findByText(
          'Số hiệu tài khoản 64171 đã có. Hãy nhập số hiệu tài khoản khác',
        ),
      ).toBeInTheDocument();
      expect(within(dialog).getByLabelText('Số hiệu tài khoản')).toBeInvalid();
      expect(within(dialog).getAllByRole('alert')).toHaveLength(1);
    });
  });

  describe('"Nguồn tiền" among the tracking dimensions (Bảng 4.2 dòng 17)', () => {
    const cash = makeAccount({
      id: 'a-1121',
      code: '1121',
      name: 'Tiền Việt Nam',
      parentId: null,
      level: 1,
      requiresCashSource: true,
    });

    it('H28 shows on, and locked, on a child of 1121', async () => {
      renderAccounts({ chart: [cash] });
      const detail = await select('1121');
      await userEvent.click(within(detail).getByRole('button', { name: 'Thêm tài khoản con' }));

      const dialog = await screen.findByRole('dialog');
      const field = within(dialog).getByRole('switch', { name: 'Nguồn tiền' });
      expect(field).toBeChecked();
      expect(field).toBeDisabled();
    });

    it('E69 shows on the edit of 1121', async () => {
      renderAccounts({ chart: [cash] });
      const detail = await select('1121');
      await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));

      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByRole('switch', { name: 'Nguồn tiền' })).toBeInTheDocument();
    });

    it.each(['Thêm tài khoản con', 'Sửa'])('H28 is not there on "%s" of 6417', async (action) => {
      renderAccounts();
      const detail = await select('6417');
      await userEvent.click(within(detail).getByRole('button', { name: action }));

      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByRole('switch', { name: 'Phòng ban' })).toBeInTheDocument();
      expect(within(dialog).queryByRole('switch', { name: 'Nguồn tiền' })).not.toBeInTheDocument();
    });
  });

  describe('editing', () => {
    it('R16 shows the control level read only without "Đổi chính sách"', async () => {
      renderAccounts({ actions: [View, Update] });
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
      const dialog = await screen.findByRole('dialog');

      expect(within(dialog).getByLabelText('Mức kiểm soát lập tay')).toHaveValue('Nhạy cảm');
      expect(
        within(dialog).getByText('Chỉ người có quyền Đổi chính sách đổi được'),
      ).toBeInTheDocument();
    });

    it('saves an account with no balance yet: the field is read only there', async () => {
      const patched = vi.fn(() => HttpResponse.json(makeAccount({ balanceNature: null })));
      server.use(http.patch('*/api/backend/accounts/:id', patched));
      renderAccounts({ chart: [makeAccount({ balanceNature: null, parentId: null })] });
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      await findToast('Đã lưu tài khoản 6417');
      expect(patched).toHaveBeenCalledTimes(1);
    });

    it('FIN-02 US-04 R60: lifting the lock asks for a regulation before anything is sent (3a)', async () => {
      const patched = vi.fn();
      server.use(
        http.patch('*/api/backend/accounts/:id', () => {
          patched();
          return HttpResponse.json(makeAccount());
        }),
        http.get('*/api/backend/accounting-regulations/options', () => HttpResponse.json([])),
      );
      renderAccounts({ chart: [makeAccount({ postingLocked: true, parentId: null })] });
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(within(dialog).getByRole('switch', { name: 'Khóa ghi sổ' }));
      await userEvent.clear(within(dialog).getByLabelText('Tên tài khoản'));
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      // R91: the name and the regulation are said by one "Lưu".
      expect(await within(dialog).findByText(/^Chưa nhập Tên tài khoản/)).toBeInTheDocument();
      expect(
        within(dialog).getByRole('combobox', { name: 'Quy chế làm căn cứ bỏ khóa ghi sổ' }),
      ).toBeInvalid();
      expect(
        await within(dialog).findByText(
          'Chưa chọn quy chế làm căn cứ bỏ khóa ghi sổ. Hãy chọn quy chế hạch toán kế toán',
        ),
      ).toBeInTheDocument();
      expect(patched).not.toHaveBeenCalled();
    });

    it('R92 asks for the regulation afresh once the lock was put back and lifted again', async () => {
      server.use(
        http.get('*/api/backend/accounting-regulations/options', () => HttpResponse.json([])),
      );
      renderAccounts({ chart: [makeAccount({ postingLocked: true, parentId: null })] });
      await userEvent.click(within(await select('6417')).getByRole('button', { name: 'Sửa' }));
      const dialog = await screen.findByRole('dialog');
      const lock = within(dialog).getByRole('switch', { name: 'Khóa ghi sổ' });
      await userEvent.click(lock);
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
      await within(dialog).findByText(/^Chưa chọn quy chế/);

      await userEvent.click(lock);
      await userEvent.click(lock);

      expect(
        await within(dialog).findByRole('combobox', {
          name: 'Quy chế làm căn cứ bỏ khóa ghi sổ',
        }),
      ).not.toBeInvalid();
      expect(within(dialog).queryByText(/^Chưa chọn quy chế/)).not.toBeInTheDocument();
    });

    it('R93 drops what the backend said once the form refuses the next "Lưu" itself', async () => {
      server.use(http.patch('*/api/backend/accounts/:id', () => HttpResponse.error()));
      renderAccounts({ chart: [makeAccount({ parentId: null })] });
      await userEvent.click(within(await select('6417')).getByRole('button', { name: 'Sửa' }));
      const dialog = await screen.findByRole('dialog');
      await userEvent.type(within(dialog).getByLabelText('Tên tài khoản'), ' mới');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
      const lost = await within(dialog).findByText(/^Không kết nối được/);

      await userEvent.clear(within(dialog).getByLabelText('Tên tài khoản'));
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      expect(await within(dialog).findByText(/^Chưa nhập Tên tài khoản/)).toBeInTheDocument();
      expect(lost).not.toBeInTheDocument();
    });

    it('H09 names the parent and keeps its dimensions on when a filter hides it', async () => {
      const parent = makeAccount({ id: 'a-641', code: '641', parentId: null, level: 1 });
      const child = makeAccount({ parentId: 'a-641', status: ECatalogStatus.Inactive });
      renderAccounts({ chart: [child], route: `${ROUTE}?status=INACTIVE` });
      server.use(http.get('*/api/backend/accounts/a-641', () => HttpResponse.json(parent)));
      const detail = await select('6417');

      expect(
        await within(detail).findByText('641 · Chi phí dịch vụ mua ngoài'),
      ).toBeInTheDocument();
    });

    it('H10, H28 a changed level is saved with the password, asked in a dialog naming the change', async () => {
      const patches: { body: unknown; password: string | null }[] = [];
      server.use(
        http.patch('*/api/backend/accounts/:id', async ({ request }) => {
          patches.push({
            body: await request.json(),
            password: request.headers.get(CONFIRM_PASSWORD_HEADER),
          });
          return HttpResponse.json(
            makeAccount({ manualControlLevel: EManualControlLevel.Blocked }),
          );
        }),
      );
      renderAccounts();
      const form = await pickLevel('Chặn');

      await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));
      const dialog = await screen.findByRole('dialog', { name: PASSWORD_DIALOG });
      expect(within(dialog).getByText(CONTROL_LEVEL_PASSWORD)).toBeInTheDocument();
      expect(patches).toEqual([]);
      await confirmPassword();

      await findToast('Đã lưu tài khoản 6417');
      expect(patches).toEqual([
        {
          body: expect.objectContaining({
            manualControlLevel: EManualControlLevel.Blocked,
          }) as unknown,
          password: 'password123',
        },
      ]);
    });

    it('E18 an edit that keeps the level is saved without a password', async () => {
      const passwords: (string | null)[] = [];
      server.use(
        http.patch('*/api/backend/accounts/:id', ({ request }) => {
          passwords.push(request.headers.get(CONFIRM_PASSWORD_HEADER));
          return HttpResponse.json(makeAccount({ name: 'Tên mới' }));
        }),
      );
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
      const form = await screen.findByRole('dialog');
      await userEvent.clear(within(form).getByLabelText('Tên tài khoản'));
      await userEvent.type(within(form).getByLabelText('Tên tài khoản'), 'Tên mới');
      await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));

      await findToast('Đã lưu tài khoản 6417');
      expect(passwords).toEqual([null]);
      expect(screen.queryByRole('dialog', { name: PASSWORD_DIALOG })).not.toBeInTheDocument();
    });

    it('R29 a wrong password stays in its dialog; "Đóng" goes back to the form as it was filled', async () => {
      const patched = vi.fn(() =>
        HttpResponse.json({ code: EApiErrorCode.PasswordConfirmationWrong }, { status: 403 }),
      );
      server.use(http.patch('*/api/backend/accounts/:id', patched));
      renderAccounts();
      const form = await pickLevel('Chặn');

      await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));
      const dialog = await confirmPassword('wrong-password');
      expect(
        await within(dialog).findByText('Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn'),
      ).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));

      expect(screen.queryByRole('dialog', { name: PASSWORD_DIALOG })).not.toBeInTheDocument();
      expect(
        within(form).getByRole('combobox', { name: 'Mức kiểm soát lập tay' }),
      ).toHaveTextContent('Chặn');
      expect(within(form).queryByRole('alert')).not.toBeInTheDocument();
      expect(patched).toHaveBeenCalledTimes(1);
    });

    it('3b refused once the password was right is told on the form, not in the password dialog', async () => {
      server.use(
        http.patch('*/api/backend/accounts/:id', () =>
          HttpResponse.json(
            { code: EApiErrorCode.AccountControlLooserThanParent, mentions: [] },
            { status: 409 },
          ),
        ),
      );
      renderAccounts();
      const form = await pickLevel('Tự do');

      await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));
      await confirmPassword();

      expect(
        await within(form).findByText(
          'Tài khoản con không được đặt mức kiểm soát lỏng hơn tài khoản cấp trên. Hãy chọn mức bằng hoặc chặt hơn',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByRole('dialog', { name: PASSWORD_DIALOG })).not.toBeInTheDocument();
    });

    it('US-04 H65: lifting the posting lock names itself in the password dialog', async () => {
      server.use(
        http.get('*/api/backend/accounting-regulations/options', () => HttpResponse.json([GROUND])),
      );
      renderAccounts({ chart: [makeAccount({ postingLocked: true, parentId: null })] });
      const form = await openUnlockForm();
      await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));

      const dialog = await screen.findByRole('dialog', { name: PASSWORD_DIALOG });
      expect(within(dialog).getByText(UNLOCK_PASSWORD)).toBeInTheDocument();
    });

    it('H30, R37 (issue #81): lifting the lock and changing the level asks once, as the unlock; "Đóng" saves nothing', async () => {
      const passwords: (string | null)[] = [];
      server.use(
        http.get('*/api/backend/accounting-regulations/options', () => HttpResponse.json([GROUND])),
        http.patch('*/api/backend/accounts/:id', async ({ request }) => {
          expect(await request.json()).toMatchObject({
            postingLocked: false,
            unlockRegulationId: GROUND.id,
            manualControlLevel: EManualControlLevel.Free,
          });
          passwords.push(request.headers.get(CONFIRM_PASSWORD_HEADER));
          return HttpResponse.json(makeAccount({ parentId: null }));
        }),
      );
      const chart = [
        makeAccount({
          postingLocked: true,
          parentId: null,
          manualControlLevel: EManualControlLevel.Blocked,
        }),
      ];
      renderAccounts({ chart });
      const form = await openUnlockForm();
      await userEvent.click(within(form).getByRole('combobox', { name: 'Mức kiểm soát lập tay' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Tự do' }));
      const submit = () => userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));

      await submit();
      const dialog = await screen.findByRole('dialog', { name: PASSWORD_DIALOG });
      expect(within(dialog).getByText(UNLOCK_PASSWORD)).toBeInTheDocument();
      expect(screen.queryByText(CONTROL_LEVEL_PASSWORD)).not.toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));
      expect(passwords).toEqual([]);

      await submit();
      await confirmPassword();
      await findToast('Đã lưu tài khoản 6417');
      expect(passwords).toEqual(['password123']);
    });

    it('H18, H29 names the children a stricter level raises, then asks the password once and saves', async () => {
      const patched = vi.fn(() =>
        HttpResponse.json(makeAccount({ manualControlLevel: EManualControlLevel.Blocked })),
      );
      let asked: string | null = null;
      renderAccounts();
      server.use(
        http.get('*/api/backend/accounts/:id/control-raise', ({ request }) => {
          asked = new URL(request.url).searchParams.get('level');
          return HttpResponse.json({ codes: ['64171', '64172'], otherCompanyCount: 0 });
        }),
        http.patch('*/api/backend/accounts/:id', patched),
      );
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
      const form = await screen.findByRole('dialog');
      await userEvent.click(within(form).getByRole('combobox', { name: 'Mức kiểm soát lập tay' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Chặn' }));
      await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));
      const confirm = await screen.findByRole('dialog', {
        name: 'Đổi 6417 sang Chặn sẽ nâng 2 tài khoản con (64171, 64172) lên Chặn. Tiếp tục?',
      });

      expect(asked).toBe(EManualControlLevel.Blocked);
      expect(patched).not.toHaveBeenCalled();
      await userEvent.click(within(confirm).getByRole('button', { name: 'Nâng và lưu' }));
      // H29: the password is asked once, after the raise is confirmed.
      expect(
        screen.queryByRole('dialog', { name: /sẽ nâng 2 tài khoản con/ }),
      ).not.toBeInTheDocument();
      expect(patched).not.toHaveBeenCalled();
      expect(await screen.findByText(CONTROL_LEVEL_PASSWORD)).toBeInTheDocument();
      await confirmPassword();
      await findToast('Đã lưu tài khoản 6417');
      expect(patched).toHaveBeenCalledTimes(1);
    });

    it('H20, H27 counts the own accounts of a company the user does not see (issue #14)', async () => {
      renderAccounts();
      server.use(
        http.get('*/api/backend/accounts/:id/control-raise', () =>
          HttpResponse.json({ codes: ['64171'], otherCompanyCount: 1 }),
        ),
      );
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
      const form = await screen.findByRole('dialog');
      await userEvent.click(within(form).getByRole('combobox', { name: 'Mức kiểm soát lập tay' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Chặn' }));
      await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));

      expect(
        await screen.findByRole('dialog', {
          name: 'Đổi 6417 sang Chặn sẽ nâng 2 tài khoản con (64171 và 1 tài khoản của pháp nhân khác) lên Chặn. Tiếp tục?',
        }),
      ).toBeInTheDocument();
    });

    it('H18 cancelling the raise saves nothing and keeps the form', async () => {
      const patched = vi.fn();
      renderAccounts();
      server.use(
        http.get('*/api/backend/accounts/:id/control-raise', () =>
          HttpResponse.json({ codes: ['64171'], otherCompanyCount: 0 }),
        ),
        http.patch('*/api/backend/accounts/:id', patched),
      );
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
      const form = await screen.findByRole('dialog');
      await userEvent.click(within(form).getByRole('combobox', { name: 'Mức kiểm soát lập tay' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Chặn' }));
      await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));
      const confirm = await screen.findByRole('dialog', { name: /sẽ nâng 1 tài khoản con/ });
      await userEvent.click(within(confirm).getByRole('button', { name: 'Không' }));

      expect(screen.getByRole('dialog', { name: 'Sửa tài khoản 6417' })).toBeInTheDocument();
      expect(patched).not.toHaveBeenCalled();
    });

    it('E12, E19 a looser level raises nothing, but asks the password too', async () => {
      const preview = vi.fn(() => HttpResponse.json({ codes: [], otherCompanyCount: 0 }));
      const patched = vi.fn(() => HttpResponse.json(makeAccount()));
      renderAccounts({ chart: [makeAccount({ parentId: null })] });
      server.use(
        http.get('*/api/backend/accounts/:id/control-raise', preview),
        http.patch('*/api/backend/accounts/:id', patched),
      );
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
      const form = await screen.findByRole('dialog');
      await userEvent.click(within(form).getByRole('combobox', { name: 'Mức kiểm soát lập tay' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Tự do' }));
      await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));
      await confirmPassword();

      await findToast('Đã lưu tài khoản 6417');
      expect(preview).not.toHaveBeenCalled();
    });

    it('E02 cuts a pasted name at 255 characters and says so', async () => {
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Thêm tài khoản con' }));
      const dialog = await screen.findByRole('dialog');
      const name = within(dialog).getByLabelText('Tên tài khoản');
      await userEvent.click(name);
      await userEvent.paste('a'.repeat(300));

      expect(name).toHaveValue('a'.repeat(255));
      expect(
        within(dialog).getByText(
          'Tên tài khoản tối đa 255 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
        ),
      ).toBeInTheDocument();
    });

    it('E01 cuts a pasted code at 20 characters and says so; typing stops there', async () => {
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Thêm tài khoản con' }));
      const dialog = await screen.findByRole('dialog');
      const code = within(dialog).getByLabelText('Số hiệu tài khoản');
      await userEvent.click(code);
      await userEvent.paste('1'.repeat(30));

      expect(code).toHaveValue(`6417${'1'.repeat(16)}`);
      expect(code).toHaveAttribute('maxLength', '20');
      expect(
        within(dialog).getByText(
          'Số hiệu tài khoản tối đa 20 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
        ),
      ).toBeInTheDocument();
    });

    it('E13 cuts a pasted English name at 255 characters and says so', async () => {
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Thêm tài khoản con' }));
      const dialog = await screen.findByRole('dialog');
      const nameEn = within(dialog).getByLabelText('Tên tiếng Anh');
      await userEvent.click(nameEn);
      await userEvent.paste('a'.repeat(300));

      expect(nameEn).toHaveValue('a'.repeat(255));
      expect(
        within(dialog).getByText(
          'Tên tiếng Anh tối đa 255 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
        ),
      ).toBeInTheDocument();
    });

    it('R22 a code pasted with a letter keeps it, says so and sends nothing', async () => {
      const posted = vi.fn();
      server.use(http.post('*/api/backend/accounts', posted));
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Thêm tài khoản con' }));
      const dialog = await screen.findByRole('dialog');
      const code = within(dialog).getByLabelText('Số hiệu tài khoản');
      await userEvent.clear(code);
      await userEvent.paste('6417A');
      await userEvent.type(within(dialog).getByLabelText('Tên tài khoản'), 'Phí sàn');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      expect(code).toHaveValue('6417A');
      expect(
        await within(dialog).findByText('Số hiệu tài khoản chỉ gồm chữ số. Hãy nhập lại'),
      ).toBeInTheDocument();
      expect(posted).not.toHaveBeenCalled();
    });

    it.each([
      ['H36', '', '64179 ', '64179'],
      ['H36', '', ' 64179', '64179'],
      ['E23', '', '64179\r\n', '64179'],
      ['E23', '6417', ' 9 ', '64179'],
    ])(
      '%s after "%s", pasting %j drops the spaces around it, with no message',
      async (_case, before, pasted, after) => {
        renderAccounts();
        const detail = await select('6417');

        await userEvent.click(within(detail).getByRole('button', { name: 'Thêm tài khoản con' }));
        const dialog = await screen.findByRole('dialog');
        const code = within(dialog).getByLabelText('Số hiệu tài khoản');
        await userEvent.clear(code);
        if (before !== '') await userEvent.type(code, before);
        await userEvent.paste(pasted);

        expect(code).toHaveValue(after);
        expect(code).not.toBeInvalid();
        expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
      },
    );

    it('E26 only spaces pasted into an empty code leave it empty, with no message', async () => {
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Thêm tài khoản con' }));
      const dialog = await screen.findByRole('dialog');
      const code = within(dialog).getByLabelText('Số hiệu tài khoản');
      await userEvent.clear(code);
      await userEvent.paste('  ');

      expect(code).toHaveValue('');
      expect(code).not.toBeInvalid();
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    });

    it.each([
      ['641 79', '641 79'],
      ['6417A ', '6417A'],
    ])('R39 a code pasted as "%s" stays as "%s" and is refused', async (pasted, after) => {
      const posted = vi.fn();
      server.use(http.post('*/api/backend/accounts', posted));
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Thêm tài khoản con' }));
      const dialog = await screen.findByRole('dialog');
      const code = within(dialog).getByLabelText('Số hiệu tài khoản');
      await userEvent.clear(code);
      await userEvent.paste(pasted);
      await userEvent.type(within(dialog).getByLabelText('Tên tài khoản'), 'Phí sàn');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      expect(code).toHaveValue(after);
      expect(code).toBeInvalid();
      expect(
        within(dialog).getByText('Số hiệu tài khoản chỉ gồm chữ số. Hãy nhập lại'),
      ).toBeInTheDocument();
      expect(posted).not.toHaveBeenCalled();
    });

    it('M2 pasting into the read-only code of "Sửa" changes nothing', async () => {
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
      const dialog = await screen.findByRole('dialog');
      const code = within(dialog).getByLabelText('Số hiệu tài khoản');
      await userEvent.click(code);
      await userEvent.paste('99');

      expect(code).toHaveValue('6417');
    });

    it('R06 a code typed with a letter keeps only the digits', async () => {
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Thêm tài khoản con' }));
      const dialog = await screen.findByRole('dialog');
      const code = within(dialog).getByLabelText('Số hiệu tài khoản');
      await userEvent.type(code, 'A1');

      expect(code).toHaveValue('64171');
    });
  });

  describe('US-01: the control level of a shared account needs the right at Hoàn Long', () => {
    const LEVEL = 'Mức kiểm soát lập tay';
    const READ_ONLY = 'Chỉ người có quyền Đổi chính sách đổi được';
    const AT_MINDRA_ONLY: IRenderOptions = { company: mindraFixture, rootActions: [] };
    const AT_BOTH: IRenderOptions = { company: mindraFixture };

    const openAdd = async () => {
      const detail = await select('6417');
      await userEvent.click(within(detail).getByRole('button', { name: 'Thêm tài khoản con' }));
      return screen.findByRole('dialog');
    };
    const openEdit = async (code: string) => {
      const detail = await select(code);
      await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
      return screen.findByRole('dialog');
    };
    const choose = async (dialog: HTMLElement, field: string, option: string) => {
      await userEvent.click(within(dialog).getByRole('combobox', { name: field }));
      await userEvent.click(await screen.findByRole('option', { name: option }));
    };
    const expectReadOnly = (dialog: HTMLElement, level: string) => {
      expect(within(dialog).getByRole('textbox', { name: LEVEL })).toHaveValue(level);
      expect(within(dialog).getByText(READ_ONLY)).toBeInTheDocument();
    };
    const expectEditable = (dialog: HTMLElement, level: string) => {
      expect(within(dialog).getByRole('combobox', { name: LEVEL })).toHaveTextContent(level);
      expect(within(dialog).queryByText(READ_ONLY)).not.toBeInTheDocument();
    };
    const fillAndSave = async (dialog: HTMLElement) => {
      await userEvent.type(within(dialog).getByLabelText('Số hiệu tài khoản'), '9');
      await userEvent.type(within(dialog).getByLabelText('Tên tài khoản'), 'Phí sàn');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    };
    /** Answers an added 64179 and keeps what was sent. */
    const captureAdd = () => {
      const bodies: unknown[] = [];
      server.use(
        http.post('*/api/backend/accounts', async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json(
            makeAccount({ id: 'a-64179', code: '64179', parentId: 'a-6417', level: 3 }),
            { status: 201 },
          );
        }),
      );
      return bodies;
    };

    it('H55 held at Mindra only: "Thêm" follows the scope chosen', async () => {
      renderAccounts(AT_MINDRA_ONLY);
      const dialog = await openAdd();
      expectEditable(dialog, 'Nhạy cảm');

      await choose(dialog, 'Phạm vi', 'Dùng chung cả nhóm');
      expectReadOnly(dialog, 'Nhạy cảm');

      await choose(dialog, 'Phạm vi', 'Riêng của pháp nhân');
      expectEditable(dialog, 'Nhạy cảm');
    });

    it('H56 held at Mindra only: "Sửa" of a shared account shows the level read only', async () => {
      renderAccounts(AT_MINDRA_ONLY);

      expectReadOnly(await openEdit('6417'), 'Nhạy cảm');
    });

    it('H56 held at Mindra only: "Sửa" of an own account lets the level be chosen', async () => {
      renderAccounts(AT_MINDRA_ONLY);

      expectEditable(await openEdit('13881'), 'Nhạy cảm');
    });

    it('H57 held at both: a shared child is added with a stricter level', async () => {
      const bodies = captureAdd();
      renderAccounts(AT_BOTH);
      const dialog = await openAdd();
      expectEditable(dialog, 'Nhạy cảm');

      await choose(dialog, 'Phạm vi', 'Dùng chung cả nhóm');
      await choose(dialog, LEVEL, 'Chặn');
      await fillAndSave(dialog);

      expect(await screen.findByText('Đã thêm tài khoản 64179')).toBeInTheDocument();
      expect(bodies).toEqual([
        expect.objectContaining({
          scope: 'SHARED',
          manualControlLevel: EManualControlLevel.Blocked,
        }),
      ]);
    });

    it('E46 a level chosen while "Riêng" is dropped with the scope, and not sent', async () => {
      const bodies = captureAdd();
      renderAccounts(AT_MINDRA_ONLY);
      const dialog = await openAdd();
      await choose(dialog, LEVEL, 'Chặn');

      await choose(dialog, 'Phạm vi', 'Dùng chung cả nhóm');
      expectReadOnly(dialog, 'Nhạy cảm');
      await fillAndSave(dialog);

      expect(await screen.findByText('Đã thêm tài khoản 64179')).toBeInTheDocument();
      expect(bodies).toEqual([expect.objectContaining({ scope: 'SHARED' })]);
      expect(bodies[0]).not.toHaveProperty('manualControlLevel');
    });

    it.each([
      ['held at Mindra only', AT_MINDRA_ONLY],
      ['held at both', AT_BOTH],
    ])('E47 the level dropped does not come back with "Riêng" (%s)', async (_who, options) => {
      renderAccounts(options);
      const dialog = await openAdd();
      await choose(dialog, LEVEL, 'Chặn');

      await choose(dialog, 'Phạm vi', 'Dùng chung cả nhóm');
      await choose(dialog, 'Phạm vi', 'Riêng của pháp nhân');

      expectEditable(dialog, 'Nhạy cảm');
    });

    it('E49 a server from before the field: a shared account is read only', async () => {
      renderAccounts({ rootActions: null });

      expectReadOnly(await openEdit('6417'), 'Nhạy cảm');
    });

    it('E49 a server from before the field: an own account is still editable', async () => {
      renderAccounts({ rootActions: null });

      expectEditable(await openEdit('13881'), 'Nhạy cảm');
    });

    const AT_HOAN_LONG_ONLY: IRenderOptions = {
      company: mindraFixture,
      actions: [View, Create, Update],
      rootActions: ALL,
    };

    it('E51 held at Hoàn Long only: the level of a shared account can be chosen in Mindra', async () => {
      renderAccounts(AT_HOAN_LONG_ONLY);

      expectEditable(await openEdit('6417'), 'Nhạy cảm');
    });

    it('E51 held at Hoàn Long only: the level of an own account of Mindra is read only', async () => {
      renderAccounts(AT_HOAN_LONG_ONLY);

      expectReadOnly(await openEdit('13881'), 'Nhạy cảm');
    });

    it('E52 held at Hoàn Long only: "Thêm" opens the level with "Dùng chung"', async () => {
      renderAccounts(AT_HOAN_LONG_ONLY);
      const dialog = await openAdd();
      expectReadOnly(dialog, 'Nhạy cảm');

      await choose(dialog, 'Phạm vi', 'Dùng chung cả nhóm');
      expectEditable(dialog, 'Nhạy cảm');
      await choose(dialog, LEVEL, 'Chặn');

      await choose(dialog, 'Phạm vi', 'Riêng của pháp nhân');
      expectReadOnly(dialog, 'Nhạy cảm');
    });

    it('E50 the right was lost at Hoàn Long meanwhile: 3c is told on the form, no password asked', async () => {
      const patched = vi.fn();
      server.use(http.patch('*/api/backend/accounts/:id', patched));
      renderAccounts(AT_BOTH);
      server.use(
        http.get('*/api/backend/accounts/:id/control-raise', () =>
          HttpResponse.json(
            { code: EApiErrorCode.AccountPolicyChangeDenied, mentions: ['Hoàn Long'] },
            { status: 403 },
          ),
        ),
      );
      const form = await pickLevel('Chặn');

      await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));

      expect(
        await within(form).findByText(
          'Bạn không có quyền đổi chính sách kế toán tại Hoàn Long. Hãy liên hệ quản trị viên',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByRole('dialog', { name: PASSWORD_DIALOG })).not.toBeInTheDocument();
      expectEditable(form, 'Chặn');
      expect(patched).not.toHaveBeenCalled();
    });
  });

  describe('status', () => {
    it('H11, R17 confirm before deactivating, and show 1b when refused', async () => {
      server.use(
        http.post('*/api/backend/accounts/:id/deactivate', () =>
          HttpResponse.json(
            { code: EApiErrorCode.AccountHasActiveChildren, mentions: [] },
            { status: 409 },
          ),
        ),
      );
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Ngừng dùng' }));
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng dùng' }));

      expect(
        await within(dialog).findByText(
          'Tài khoản còn tài khoản con Đang dùng. Hãy ngừng dùng các tài khoản con trước',
        ),
      ).toBeInTheDocument();
    });

    /** The chart as the backend filters it, 6417 at `status` until a write moves it. */
    const serveMoving = (status: ECatalogStatus) => {
      const db = { account: makeAccount({ status, parentId: null }) };
      const move = (to: ECatalogStatus) => () => {
        db.account = { ...db.account, status: to };
        return HttpResponse.json(db.account);
      };
      server.use(
        http.get('*/api/backend/accounts', ({ request }) => {
          const asked = new URL(request.url).searchParams.get('status');
          return HttpResponse.json(
            asked === ECatalogStatusFilter.All || asked === db.account.status ? [db.account] : [],
          );
        }),
        http.post('*/api/backend/accounts/:id/deactivate', move(ECatalogStatus.Inactive)),
        http.post('*/api/backend/accounts/:id/reactivate', move(ECatalogStatus.Active)),
      );
    };
    const statusFilter = () => screen.getByRole('combobox', { name: 'Trạng thái' });
    const deactivate = async () => {
      const detail = await select('6417');
      await userEvent.click(within(detail).getByRole('button', { name: 'Ngừng dùng' }));
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng dùng' }));
    };
    const findDetailWith = async (button: string) => {
      const detail = await screen.findByRole('region', { name: 'Chi tiết tài khoản' });
      return within(detail).findByRole('button', { name: button });
    };

    it('H11, H24 the status filter follows a deactivated account, which stays selected', async () => {
      renderAccounts();
      serveMoving(ECatalogStatus.Active);

      await deactivate();

      await findToast('Đã ngừng dùng tài khoản 6417');
      expect(await findDetailWith('Dùng lại')).toBeInTheDocument();
      expect(statusFilter()).toHaveTextContent('Ngừng dùng');
      expect(screen.getByRole('row', { name: /^6417/ })).toBeInTheDocument();
    });

    it('H12, H25 the status filter follows a reactivated account, which stays selected', async () => {
      renderAccounts({ route: `${ROUTE}?status=INACTIVE` });
      serveMoving(ECatalogStatus.Inactive);
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Dùng lại' }));

      await findToast('Đã dùng lại tài khoản 6417');
      expect(await findDetailWith('Ngừng dùng')).toBeInTheDocument();
      expect(statusFilter()).toHaveTextContent('Đang dùng');
    });

    it.each([
      ['E15', 'ALL', 'Tất cả'],
      ['E17 (6417 shown as a parent)', 'INACTIVE', 'Ngừng dùng'],
    ])('%s: a filter the account still meets is kept', async (_case, status, label) => {
      renderAccounts({ route: `${ROUTE}?status=${status}` });
      serveMoving(ECatalogStatus.Active);
      server.use(
        http.get('*/api/backend/accounts', () =>
          HttpResponse.json([makeAccount({ parentId: null })]),
        ),
      );

      await deactivate();

      await findToast('Đã ngừng dùng tài khoản 6417');
      expect(statusFilter()).toHaveTextContent(label);
      expect(screen.getByRole('region', { name: 'Chi tiết tài khoản' })).toBeInTheDocument();
    });

    it('H26 the status filter offers "Tất cả", "Đang dùng" chosen at first', async () => {
      renderAccounts();
      serveMoving(ECatalogStatus.Inactive);
      await waitFor(() => expect(statusFilter()).toHaveTextContent('Đang dùng'));

      await userEvent.click(statusFilter());
      expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
        'Đang dùng',
        'Ngừng dùng',
        'Tất cả',
      ]);
      await userEvent.click(screen.getByRole('option', { name: 'Tất cả' }));

      expect(await screen.findByRole('row', { name: /^6417/ })).toHaveTextContent('Ngừng dùng');
    });

    it('H11 says it is done even when the account leaves the tree before the write answers', async () => {
      let chart = CHART;
      const write = gate();
      const { queryClient } = renderAccounts();
      server.use(
        http.get('*/api/backend/accounts', () => HttpResponse.json(chart)),
        http.post('*/api/backend/accounts/:id/deactivate', async () => {
          chart = CHART.filter(({ code }) => code !== '6417');
          await write.passed;
          return HttpResponse.json(makeAccount({ status: ECatalogStatus.Inactive }));
        }),
      );
      await deactivate();
      await leaveTree(queryClient);
      write.open();

      await findToast('Đã ngừng dùng tài khoản 6417');
      expect(statusFilter()).toHaveTextContent('Ngừng dùng');
    });

    it.each([
      [
        'H21',
        'Ngừng dùng',
        'Ngừng dùng tài khoản 6417?',
        'Tài khoản sẽ không chọn được trên chứng từ mới',
        'default',
      ],
      ['H22', 'Xóa', 'Xóa tài khoản 6417?', 'Việc này không hoàn tác được', 'destructive'],
    ] as const)(
      '%s "%s" asks in the words and the colour of QT-93 d; "Không" does nothing',
      async (_case, name, title, body, variant) => {
        const sent = vi.fn();
        renderAccounts();
        server.use(
          http.post('*/api/backend/accounts/:id/deactivate', sent),
          http.delete('*/api/backend/accounts/:id', sent),
        );
        const detail = await select('6417');

        await userEvent.click(within(detail).getByRole('button', { name }));
        const dialog = await screen.findByRole('dialog', { name: title });
        expect(within(dialog).getByText(body)).toBeInTheDocument();
        // H38: only what cannot be undone is red.
        expect(within(dialog).getByRole('button', { name })).toHaveClass(
          buttonVariants({ variant }),
        );
        await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(sent).not.toHaveBeenCalled();
      },
    );

    it('H13 says it is done and selects the parent once the account is deleted', async () => {
      let chart = CHART;
      const write = gate();
      const { queryClient } = renderAccounts();
      server.use(
        http.get('*/api/backend/accounts', () => HttpResponse.json(chart)),
        http.delete('*/api/backend/accounts/:id', async () => {
          chart = CHART.filter(({ code }) => code !== '6417');
          await write.passed;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Xóa' }));
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));
      await leaveTree(queryClient);
      write.open();

      await findToast('Đã xóa tài khoản 6417');
      const parentDetail = await screen.findByRole('region', { name: 'Chi tiết tài khoản' });
      expect(within(parentDetail).getByText('641 · Chi phí bán hàng')).toBeInTheDocument();
    });

    it('US-01 E27, R41 a refusal is on the page until the next action is done', async () => {
      renderAccounts({ route: `${ROUTE}?status=INACTIVE` });
      serveMoving(ECatalogStatus.Inactive);
      server.use(
        http.post(
          '*/api/backend/accounts/:id/reactivate',
          () => HttpResponse.json({ code: EApiErrorCode.Internal }, { status: 500 }),
          { once: true },
        ),
      );
      const detail = await select('6417');
      const main = screen.getByRole('main');

      await userEvent.click(within(detail).getByRole('button', { name: 'Dùng lại' }));
      expect(await within(main).findByRole('alert')).toBeInTheDocument();
      await userEvent.click(within(detail).getByRole('button', { name: 'Dùng lại' }));

      await findToast('Đã dùng lại tài khoản 6417');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('US-01 E28 the refusal of an export does not come back once an action is done', async () => {
      renderAccounts({ route: `${ROUTE}?status=ALL` });
      serveMoving(ECatalogStatus.Active);
      server.use(
        http.post('*/api/backend/accounts/export', () =>
          HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
        ),
      );
      const refusal = 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên';
      await userEvent.click(await screen.findByRole('button', { name: 'Xuất ra Excel' }));
      await screen.findByText(refusal);

      await deactivate();

      await findToast('Đã ngừng dùng tài khoản 6417');
      expect(screen.queryByText(refusal)).not.toBeInTheDocument();
    });

    it('H12 offers "Dùng lại" on an inactive account', async () => {
      renderAccounts({ chart: [makeAccount({ status: ECatalogStatus.Inactive, parentId: null })] });

      const detail = await select('6417');

      expect(within(detail).getByRole('button', { name: 'Dùng lại' })).toBeInTheDocument();
      expect(
        within(detail).queryByRole('button', { name: 'Thêm tài khoản con' }),
      ).not.toBeInTheDocument();
    });
  });

  describe('the branch of the row a save selects (QT-93 a, b)', () => {
    const own = (id: string, code: string) =>
      makeAccount({ id, code, parentId: 'a-6417', level: 3, isOwn: true });
    const top = (id: string, code: string) => makeAccount({ id, code, parentId: null, level: 1 });
    const CHILD = own('a-64171', '64171');
    const OTHER = makeAccount({ id: 'a-6421', code: '6421', parentId: 'a-642' });
    const TREE = [top('a-641', '641'), makeAccount(), CHILD, top('a-642', '642'), OTHER];

    /** The tree as a backend keeps it: each write changes what the next read gives. */
    const renderTree = (start = TREE) => {
      const db = { rows: start };
      const put = (saved: IAccountView) => {
        db.rows = db.rows.map((row) => (row.id === saved.id ? saved : row));
        return HttpResponse.json(saved);
      };
      renderAccounts({ chart: start, route: `${ROUTE}?status=ALL` });
      server.use(
        http.get('*/api/backend/accounts', () => HttpResponse.json(db.rows)),
        http.post('*/api/backend/accounts', () => {
          const added = own('a-64172', '64172');
          db.rows = db.rows.flatMap((row) => (row.id === CHILD.id ? [row, added] : [row]));
          return HttpResponse.json(added, { status: 201 });
        }),
        http.patch<{ id: string }>('*/api/backend/accounts/:id', ({ params }) =>
          put(params.id === OTHER.id ? OTHER : CHILD),
        ),
        http.post('*/api/backend/accounts/:id/deactivate', () =>
          put({ ...CHILD, status: ECatalogStatus.Inactive }),
        ),
        http.post('*/api/backend/accounts/:id/reactivate', () => put(CHILD)),
        http.delete('*/api/backend/accounts/:id', () => {
          db.rows = db.rows.filter(({ id }) => id !== CHILD.id);
          return new HttpResponse(null, { status: 204 });
        }),
      );
      return { db };
    };
    /** By the keyboard: a click on the arrow selects the row of the branch too. */
    const fold = async (code: string) => {
      screen.getByRole('button', { name: code }).focus();
      await userEvent.keyboard('{ArrowLeft}');
    };
    const findRow = async (code: string) =>
      screen.findByRole('row', { name: new RegExp(`^${code} `) });
    const queryRow = (code: string) => screen.queryByRole('row', { name: new RegExp(`^${code} `) });
    const press = async (name: string) => {
      const button = within(screen.getByRole('region', { name: 'Chi tiết tài khoản' })).getByRole(
        'button',
        { name },
      );
      await waitFor(() => expect(button).toBeEnabled());
      await userEvent.click(button);
    };
    const answer = async (name: string) =>
      userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name }));
    const filterStatus = async (status: string) => {
      await userEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }));
      await userEvent.click(await screen.findByRole('option', { name: status }));
    };
    const addChild = async () => {
      await press('Thêm tài khoản con');
      const dialog = await screen.findByRole('dialog');
      await userEvent.type(within(dialog).getByLabelText('Số hiệu tài khoản'), '2');
      await userEvent.type(within(dialog).getByLabelText('Tên tài khoản'), 'Phí sàn');
      await answer('Lưu');
      expect(await screen.findByText('Đã thêm tài khoản 64172')).toBeInTheDocument();
    };

    it('H33 opens to show the new child; another closed branch stays closed', async () => {
      renderTree();
      await select('6417');
      await fold('6417');
      await fold('642');
      await fold('641');
      expect(queryRow('6417')).not.toBeInTheDocument();

      await addChild();

      expect(await findRow('64172')).toHaveAttribute('aria-selected', 'true');
      expect(queryRow('6421')).not.toBeInTheDocument();
    });

    it.each([
      ['Sửa', 'Lưu', 'Đã lưu tài khoản 64171', TREE],
      ['Ngừng dùng', 'Ngừng dùng', 'Đã ngừng dùng tài khoản 64171', TREE],
      [
        'Dùng lại',
        null,
        'Đã dùng lại tài khoản 64171',
        TREE.map((row) => (row === CHILD ? { ...row, status: ECatalogStatus.Inactive } : row)),
      ],
    ])('H34 opens after "%s"', async (action, confirm, notice, start) => {
      renderTree(start);
      await select('64171');
      await fold('6417');
      expect(queryRow('64171')).not.toBeInTheDocument();

      await press(action);
      if (confirm !== null) await answer(confirm);

      expect(await screen.findByText(notice)).toBeInTheDocument();
      expect(await findRow('64171')).toHaveAttribute('aria-selected', 'true');
    });

    it('H34 after "Xóa" shows the parent, which is then selected', async () => {
      renderTree();
      await select('64171');
      await fold('641');

      await press('Xóa');
      await answer('Xóa');

      expect(await screen.findByText('Đã xóa tài khoản 64171')).toBeInTheDocument();
      expect(await findRow('6417')).toHaveAttribute('aria-selected', 'true');
    });

    it('E22 a branch closed again stays closed until the next save', async () => {
      renderTree();
      await select('6417');
      await fold('6417');
      await addChild();
      await findRow('64172');

      await fold('6417');
      expect(queryRow('64172')).not.toBeInTheDocument();
      expect(screen.getByText('64172 · Chi phí dịch vụ mua ngoài')).toBeInTheDocument();
      await select('642');
      await filterStatus('Đang dùng');
      await filterStatus('Tất cả');
      await findRow('6417');

      expect(queryRow('64172')).not.toBeInTheDocument();
    });

    it('E24 a branch a save opened stays open after a save in another branch', async () => {
      renderTree();
      await select('6417');
      await fold('641');
      await addChild();
      await findRow('64172');

      await select('6421');
      await press('Sửa');
      await answer('Lưu');

      expect(await screen.findByText('Đã lưu tài khoản 6421')).toBeInTheDocument();
      expect(await findRow('64172')).toBeInTheDocument();
    });

    it('E25 stays open when a search leaves the saved row out', async () => {
      const found = makeAccount({ id: 'a-6418', code: '6418' });
      const { db } = renderTree([...TREE.slice(0, 3), found, ...TREE.slice(3)]);
      server.use(
        http.get('*/api/backend/accounts', ({ request }) =>
          HttpResponse.json(
            new URL(request.url).searchParams.get('q') === '6418' ? [TREE[0], found] : db.rows,
          ),
        ),
      );
      await select('6417');
      await fold('641');
      await addChild();
      await findRow('64172');

      const search = screen.getByRole('searchbox', { name: /./ });
      await userEvent.type(search, '6418');
      await waitFor(() => expect(queryRow('642')).not.toBeInTheDocument());
      expect(queryRow('6418')).toBeInTheDocument();
      await userEvent.clear(search);

      expect(await findRow('64172')).toBeInTheDocument();
    });
  });

  describe('the detail reads the parent (mục 2.3 dòng 7, 12)', () => {
    const LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';
    const FAILED =
      'Hệ thống gặp lỗi, mã tra cứu req-20. Hãy thử lại hoặc gửi mã này cho quản trị viên';
    const PARENT_PATH = '*/api/backend/accounts/a-641';
    const button = (detail: HTMLElement, name: string) =>
      within(detail).getByRole('button', { name });

    it('H35 says the connection was lost; "Tải lại" reads it and "Sửa" opens', async () => {
      renderAccounts();
      let isLost = true;
      server.use(
        http.get(PARENT_PATH, () => (isLost ? HttpResponse.error() : HttpResponse.json(CHART[0]))),
      );
      const detail = await select('6417');

      expect(await within(detail).findByText(LOST)).toBeInTheDocument();
      expect(button(detail, 'Sửa')).toBeDisabled();
      isLost = false;
      await userEvent.click(button(detail, 'Tải lại'));

      expect(await within(detail).findByText('641 · Chi phí bán hàng')).toBeInTheDocument();
      expect(within(detail).queryByText(LOST)).not.toBeInTheDocument();
      await userEvent.click(button(detail, 'Sửa'));
      expect(await screen.findByRole('dialog', { name: 'Sửa tài khoản 6417' })).toBeInTheDocument();
    });

    it('H35 says so too when the browser is offline and the read never starts', async () => {
      renderAccounts();
      await screen.findByRole('row', { name: /^6417/ });
      onlineManager.setOnline(false);
      try {
        const detail = await select('6417');

        expect(await within(detail).findByText(LOST)).toBeInTheDocument();
        expect(button(detail, 'Sửa')).toBeDisabled();
      } finally {
        act(() => onlineManager.setOnline(true));
      }
    });

    it('R38 a failure of the server shows its lookup code, and stays while it is read again', async () => {
      const second = gate();
      let reads = 0;
      renderAccounts();
      server.use(
        http.get(PARENT_PATH, async () => {
          reads += 1;
          if (reads === 2) await second.passed;
          return HttpResponse.json(
            { code: EApiErrorCode.Internal, message: 'x', requestId: 'req-20' },
            { status: 500 },
          );
        }),
      );
      const detail = await select('6417');

      expect(await within(detail).findByText(FAILED)).toBeInTheDocument();
      expect(button(detail, 'Ngừng dùng')).toBeEnabled();
      expect(button(detail, 'Xóa')).toBeEnabled();
      await userEvent.click(button(detail, 'Thử lại'));
      expect(button(detail, 'Thử lại')).toBeDisabled();
      expect(within(detail).getByText(FAILED)).toBeInTheDocument();
      second.open();

      await waitFor(() => expect(button(detail, 'Thử lại')).toBeEnabled());
      expect(within(detail).getByText(FAILED)).toBeInTheDocument();
      expect(button(detail, 'Sửa')).toBeDisabled();
    });

    it('R40 says nothing of an account with no parent, nor while the parent is being read', async () => {
      const read = gate();
      renderAccounts();
      server.use(
        http.get(PARENT_PATH, async () => {
          await read.passed;
          return HttpResponse.json(CHART[0]);
        }),
      );

      const top = await select('641');
      expect(within(top).queryByRole('alert')).not.toBeInTheDocument();
      expect(button(top, 'Sửa')).toBeEnabled();

      const detail = await select('6417');
      expect(button(detail, 'Sửa')).toBeDisabled();
      expect(within(detail).queryByRole('alert')).not.toBeInTheDocument();
      read.open();
      await waitFor(() => expect(button(detail, 'Sửa')).toBeEnabled());
    });

    it('H37 names the company under the scope of an own account, and only there', async () => {
      renderAccounts();
      const labels = (detail: HTMLElement) =>
        within(detail)
          .getAllByRole('term')
          .map(({ textContent }) => textContent);

      const own = await select('13881');
      expect(labels(own).slice(3, 5)).toEqual(['Phạm vi', 'Pháp nhân']);
      expect(within(own).getByText(hoanLongFixture.name)).toBeInTheDocument();

      expect(labels(await select('6417'))).not.toContain('Pháp nhân');
    });
  });

  describe('export', () => {
    it('H05 writes the file, then has it logged, and says how many accounts', async () => {
      const logged = vi.fn<(url: string) => void>();
      server.use(
        http.post('*/api/backend/accounts/export', () =>
          HttpResponse.json({
            companyName: 'Hoàn Long',
            exportedAt: '2027-01-05T02:15:00.000Z',
            exportedBy: 'Kế toán',
            rows: CHART,
          }),
        ),
        http.post('*/api/backend/accounts/export/done', ({ request }) => {
          logged(request.url);
          return new HttpResponse(null, { status: 204 });
        }),
      );
      renderAccounts({ route: `${ROUTE}?type=EXPENSE` });

      await userEvent.click(await screen.findByRole('button', { name: 'Xuất ra Excel' }));

      await findToast('Đã xuất 3 tài khoản ra Excel');
      expect(writer.toFile).toHaveBeenCalledTimes(1);
      expect(logged).toHaveBeenCalledTimes(1);
      expect(logged.mock.calls[0]?.[0]).toContain('type=EXPENSE');
    });

    it('shows the refusal when the written file cannot be logged, not "Đã xuất"', async () => {
      server.use(
        http.post('*/api/backend/accounts/export', () =>
          HttpResponse.json({
            companyName: 'HL',
            exportedAt: '2027-01-05T02:15:00.000Z',
            exportedBy: 'KT',
            rows: CHART,
          }),
        ),
        http.post('*/api/backend/accounts/export/done', () =>
          HttpResponse.json(
            { code: EApiErrorCode.PermissionDenied, mentions: [] },
            { status: 403 },
          ),
        ),
      );
      renderAccounts();

      await userEvent.click(await screen.findByRole('button', { name: 'Xuất ra Excel' }));

      expect(
        await screen.findByText('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'),
      ).toBeInTheDocument();
      expect(screen.queryByText('Đã xuất 3 tài khoản ra Excel')).not.toBeInTheDocument();
    });

    it('has nothing logged once another user logged in on the tab (FIN-01 QT-08 d)', async () => {
      let userId = 'u-1';
      const logged = vi.fn();
      server.use(
        http.post('*/api/backend/accounts/export', () => {
          userId = 'u-2';
          return HttpResponse.json({
            companyName: 'HL',
            exportedAt: '2027-01-05T02:15:00.000Z',
            exportedBy: 'KT',
            rows: CHART,
          });
        }),
        http.post('*/api/backend/accounts/export/done', () => {
          logged();
          return new HttpResponse(null, { status: 204 });
        }),
      );
      renderAccounts();

      const button = await screen.findByRole('button', { name: 'Xuất ra Excel' });
      const stop = setSessionUserReader(() => userId);
      await userEvent.click(button);

      await waitFor(() => expect(writer.toFile).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(button).toBeEnabled());
      expect(logged).not.toHaveBeenCalled();
      stop();
    });

    it('says 6b when the connection is lost before the rows came, not that nothing was saved', async () => {
      server.use(http.post('*/api/backend/accounts/export', () => HttpResponse.error()));
      renderAccounts();

      await userEvent.click(await screen.findByRole('button', { name: 'Xuất ra Excel' }));

      expect(await screen.findByText('Xuất tệp không thành công. Hãy thử lại')).toBeInTheDocument();
      expect(writer.toFile).not.toHaveBeenCalled();
      expect(screen.queryByText(/Dữ liệu chưa được lưu/)).not.toBeInTheDocument();
    });

    it('does not say the file failed when the connection is lost while it is logged', async () => {
      server.use(
        http.post('*/api/backend/accounts/export', () =>
          HttpResponse.json({
            companyName: 'HL',
            exportedAt: '2027-01-05T02:15:00.000Z',
            exportedBy: 'KT',
            rows: CHART,
          }),
        ),
        http.post('*/api/backend/accounts/export/done', () => HttpResponse.error()),
      );
      renderAccounts();

      await userEvent.click(await screen.findByRole('button', { name: 'Xuất ra Excel' }));

      expect(
        await screen.findByText('Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.'),
      ).toBeInTheDocument();
      expect(writer.toFile).toHaveBeenCalledTimes(1);
      expect(screen.queryByText(/^Xuất tệp không thành công/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Dữ liệu chưa được lưu/)).not.toBeInTheDocument();
    });

    it('R13 says 6b when the file fails, and has nothing logged', async () => {
      writer.toFile.mockRejectedValueOnce(new Error('disk'));
      const logged = vi.fn();
      server.use(
        http.post('*/api/backend/accounts/export', () =>
          HttpResponse.json({
            companyName: 'HL',
            exportedAt: '2027-01-05T02:15:00.000Z',
            exportedBy: 'KT',
            rows: CHART,
          }),
        ),
        http.post('*/api/backend/accounts/export/done', () => {
          logged();
          return new HttpResponse(null, { status: 204 });
        }),
      );
      renderAccounts();

      await userEvent.click(await screen.findByRole('button', { name: 'Xuất ra Excel' }));

      await waitFor(() => {
        expect(screen.getByText('Xuất tệp không thành công. Hãy thử lại')).toBeInTheDocument();
      });
      expect(logged).not.toHaveBeenCalled();
    });
  });

  it('opens the chart from "Danh mục"', async () => {
    const router = renderAccounts({ route: '/catalogs' });

    await userEvent.click(await screen.findByRole('link', { name: 'Hệ thống tài khoản' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTE);
    });
  });
});
