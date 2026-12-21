import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ECatalogStatus,
  EManualControlLevel,
  EPermissionAction,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { accountKeys } from '@/features/account';
import { I18nProvider } from '@/i18n';
import {
  hoanLongFixture,
  makeAccount,
  server,
  sessionUserFixture,
  stubModalDialogs,
} from '@/test-utils';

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
  company?: IWorkingCompany;
  isAdministrator?: boolean;
  chart?: IAccountView[];
  route?: string;
}

const renderAccounts = ({
  actions = ALL,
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
        <RouterProvider router={router} />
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

      expect(await screen.findByText('Đã thêm tài khoản 64171')).toBeInTheDocument();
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

    it('R07 shows the sentence of 4b the backend answers', async () => {
      server.use(
        http.post('*/api/backend/accounts', () =>
          HttpResponse.json(
            { code: EApiErrorCode.AccountCodeTaken, mentions: [] },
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
        await within(dialog).findByText('Số hiệu tài khoản đã tồn tại. Hãy nhập số hiệu khác'),
      ).toBeInTheDocument();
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

      expect(await screen.findByText('Đã lưu tài khoản 6417')).toBeInTheDocument();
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
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      expect(
        await within(dialog).findByText(
          'Chưa chọn quy chế làm căn cứ bỏ khóa ghi sổ. Hãy chọn quy chế hạch toán kế toán',
        ),
      ).toBeInTheDocument();
      expect(patched).not.toHaveBeenCalled();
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

    it('H10 sends a changed level with "Đổi chính sách"', async () => {
      let body: unknown;
      server.use(
        http.patch('*/api/backend/accounts/:id', async ({ request }) => {
          body = await request.json();
          return HttpResponse.json(
            makeAccount({ manualControlLevel: EManualControlLevel.Blocked }),
          );
        }),
      );
      renderAccounts();
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(
        within(dialog).getByRole('combobox', { name: 'Mức kiểm soát lập tay' }),
      );
      await userEvent.click(await screen.findByRole('option', { name: 'Chặn' }));
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      expect(await screen.findByText('Đã lưu tài khoản 6417')).toBeInTheDocument();
      expect(body).toMatchObject({ manualControlLevel: EManualControlLevel.Blocked });
    });

    it('H18 names the children a stricter level raises, and saves once confirmed', async () => {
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
      expect(await screen.findByText('Đã lưu tài khoản 6417')).toBeInTheDocument();
      expect(patched).toHaveBeenCalledTimes(1);
    });

    it('H20 counts the own accounts of a company the user does not see (issue #14)', async () => {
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
          name: 'Đổi 6417 sang Chặn sẽ nâng 2 tài khoản con (64171 và 1 tài khoản của công ty khác) lên Chặn. Tiếp tục?',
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

    it('E12 a looser level asks nothing first', async () => {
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

      expect(await screen.findByText('Đã lưu tài khoản 6417')).toBeInTheDocument();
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

    it('H11 says it is done when the deactivated account leaves the "Đang dùng" tree', async () => {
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
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Ngừng dùng' }));
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng dùng' }));
      await leaveTree(queryClient);
      write.open();

      expect(await screen.findByText('Đã ngừng dùng tài khoản 6417')).toBeInTheDocument();
    });

    it('H12 says it is done when the reactivated account leaves the "Ngừng dùng" tree', async () => {
      let chart = [makeAccount({ status: ECatalogStatus.Inactive, parentId: null })];
      const write = gate();
      const { queryClient } = renderAccounts({ chart, route: `${ROUTE}?status=INACTIVE` });
      server.use(
        http.get('*/api/backend/accounts', () => HttpResponse.json(chart)),
        http.post('*/api/backend/accounts/:id/reactivate', async () => {
          chart = [];
          await write.passed;
          return HttpResponse.json(makeAccount({ parentId: null }));
        }),
      );
      const detail = await select('6417');

      await userEvent.click(within(detail).getByRole('button', { name: 'Dùng lại' }));
      await leaveTree(queryClient);
      write.open();

      expect(await screen.findByText('Đã dùng lại tài khoản 6417')).toBeInTheDocument();
    });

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

      expect(await screen.findByText('Đã xóa tài khoản 6417')).toBeInTheDocument();
      const parentDetail = await screen.findByRole('region', { name: 'Chi tiết tài khoản' });
      expect(within(parentDetail).getByText('641 · Chi phí bán hàng')).toBeInTheDocument();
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

      expect(await screen.findByText('Đã xuất 3 tài khoản ra Excel')).toBeInTheDocument();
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
