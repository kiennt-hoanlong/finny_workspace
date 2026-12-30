import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import { isSessionElsewhere, learnWorkingCompanyMove, setWorkingCompanyMoveReader } from '@/lib';
import {
  accountingOverviewFixture,
  companyPageFixture,
  employeeFormOptionsFixture,
  employeeListRowFixture,
  hoanLongFixture,
  mindraFixture,
  myProfileFixture,
  server,
  sessionUserFixture,
  stubViewportWidth,
  userListItemFixture,
  userPageFixture,
} from '@/test-utils';
import { ToastProvider } from '@mindra-ui';

import { routes } from '../router';

import type {
  IAccountingOverview,
  IDepartmentTree,
  IProfileRole,
  IWorkingCompany,
} from '@finny/shared';

const PROFILE_URL = '*/api/backend/me/profile';
const OVERVIEW_URL = '*/api/backend/accounting/overview';
const VIEW_HR = composePermissionCode(EAuditModule.Fin01Hr, EPermissionAction.View);
const VIEW_USERS = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
const VIEW_ACCOUNTS = composePermissionCode(EAuditModule.Fin02, EPermissionAction.View);
const VIEW_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);
const VIEW_LEDGER = composePermissionCode(EAuditModule.Fin13, EPermissionAction.View);
const CREATE_ENTRIES = composePermissionCode(EAuditModule.Fin13, EPermissionAction.Create);
const ADMIN_TILES = ['Người dùng', 'Pháp nhân'];
const HR_TILES = ['Phòng ban', 'Nhân viên'];
const REPORT_VIEWER_TILES = ['Kế toán', 'Danh mục'];
const ACCOUNTING_TILES = ['Bút toán nháp', 'Đối soát', 'Lương nhập bù', 'Bút toán nhập bù'];
const SWITCH_ANSWER_MS = 30;
const NO_SCREENS = /chưa có màn hình nào ở bản hiện tại/;

const roleAt = (company: IWorkingCompany, role: ECompanyRole): IProfileRole => ({
  companyId: company.id,
  companyName: company.name,
  role,
  roleName: role,
});

const profileOf = (roles: IProfileRole[]) => HttpResponse.json({ ...myProfileFixture, roles });

interface IRenderHomeOptions {
  roles?: IProfileRole[];
  permissions?: string[];
  activeCompany?: IWorkingCompany;
  isAdministrator?: boolean;
  route?: string;
}

/** The whole app, signed in by default as Nhân sự at Hoàn Long. */
const renderHome = ({
  roles = [roleAt(hoanLongFixture, ECompanyRole.Hr)],
  permissions = [VIEW_HR],
  activeCompany = hoanLongFixture,
  isAdministrator = false,
  route = '/',
}: IRenderHomeOptions = {}) => {
  stubViewportWidth(1440);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany, isAdministrator, permissions }),
    ),
    http.get('*/api/backend/auth/companies', () =>
      HttpResponse.json([hoanLongFixture, mindraFixture]),
    ),
    http.get(PROFILE_URL, () => profileOf(roles)),
    http.get('*/api/backend/departments', () =>
      HttpResponse.json({ rows: [], canCreate: true } satisfies IDepartmentTree),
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
  return { router, queryClient };
};

/** Answers the reads of the profile only once the returned function is called. */
const holdProfile = (roles: IProfileRole[]): (() => void) => {
  let release = (): void => undefined;
  const isReleased = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(PROFILE_URL, async () => {
      await isReleased;
      return profileOf(roles);
    }),
  );
  return release;
};

/** The page itself, without the side menu and the header. */
const page = (): HTMLElement => screen.getByRole('main');

const tileTitles = (): (string | null)[] =>
  within(page())
    .queryAllByRole('link')
    .map((link) => link.textContent);

const isWaiting = (): boolean => page().querySelector('[aria-busy="true"]') !== null;

const findTiles = async (titles: string[]): Promise<void> =>
  waitFor(() => expect(tileTitles()).toEqual(titles));

/** The home page, once it has read the roles of the user. */
const waitForRoles = async (queryClient: QueryClient): Promise<void> => {
  await screen.findByRole('heading', { level: 1, name: 'Finny' });
  await waitFor(() => expect(queryClient.getQueryState(['profile', 'me'])?.status).toBe('success'));
  await waitFor(() => expect(isWaiting()).toBe(false));
};

const openTile = async (name: string): Promise<void> =>
  userEvent.click(await within(await screen.findByRole('main')).findByRole('link', { name }));

const goHome = async (): Promise<void> =>
  userEvent.click(screen.getByRole('link', { name: 'Tổng quan' }));

const switchTo = async (from: RegExp, to: RegExp): Promise<void> => {
  await userEvent.click(await screen.findByRole('button', { name: from }));
  await userEvent.click(screen.getByRole('menuitemradio', { name: to }));
};

/** Answers a change of the working company with the cells the user holds at each one. */
const acceptSwitch = (permissionsAt: Record<string, string[]>): void => {
  server.use(
    http.post('*/api/backend/auth/active-company', async ({ request }) => {
      // As over a network: the page is drawn again between the click and the answer.
      await delay(SWITCH_ANSWER_MS);
      const body = JSON.stringify(await request.json());
      const company = body.includes(mindraFixture.id) ? mindraFixture : hoanLongFixture;
      return HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: company,
        permissions: permissionsAt[company.id] ?? [],
      });
    }),
  );
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('home page of Nhân sự (FIN-01 UC 4.1 bước 6)', () => {
  it('shows the departments, then the employees, and nothing else (H01)', async () => {
    renderHome();

    await findTiles(HR_TILES);
    const [departments, employees] = within(page()).getAllByRole('listitem');
    expect(departments).toHaveTextContent(
      /^Phòng banCây phòng ban và trưởng phòng của từng pháp nhân$/,
    );
    expect(employees).toHaveTextContent(/^Nhân viênHồ sơ nhân viên, tài khoản nhận lương đã che$/);
    expect(screen.queryByText(NO_SCREENS)).not.toBeInTheDocument();
  });

  it('opens the screen of each tile (H02)', async () => {
    const { router } = renderHome();

    await openTile('Nhân viên');
    expect(router.state.location.pathname).toBe('/system/employees');
    expect(await screen.findByRole('link', { name: 'Đặng Thu Trang' })).toBeInTheDocument();

    await goHome();
    await openTile('Phòng ban');
    expect(router.state.location.pathname).toBe('/system/departments');
    expect(await screen.findByRole('heading', { level: 1, name: 'Phòng ban' })).toBeVisible();
  });

  it('shows the same tiles when opened from the side menu (H03)', async () => {
    renderHome({ route: '/system/employees' });
    await screen.findByRole('link', { name: 'Đặng Thu Trang' });

    await goHome();
    await findTiles(HR_TILES);
  });

  it('keeps the tiles while the working company is inactive (E03)', async () => {
    renderHome({ activeCompany: { ...hoanLongFixture, isActive: false } });

    await findTiles(HR_TILES);
    expect(screen.getByText(/đang ngừng hoạt động nên chỉ xem được/)).toBeInTheDocument();

    await openTile('Nhân viên');
    expect(await screen.findByRole('link', { name: 'Đặng Thu Trang' })).toBeInTheDocument();
  });

  it('shows the tiles in English, in the same order (E07)', async () => {
    renderHome();
    await findTiles(HR_TILES);

    await userEvent.click(screen.getByRole('button', { name: 'en' }));
    await findTiles(['Departments', 'Employees']);
    expect(
      within(page()).getByText('Department tree and heads of each legal entity'),
    ).toBeVisible();
  });
});

describe('home page of Xem báo cáo (FIN-01 UC 4.1 bước 6)', () => {
  const reportViewer = {
    roles: [roleAt(hoanLongFixture, ECompanyRole.ReportViewer)],
    permissions: [VIEW_ACCOUNTS, VIEW_PARTNERS, VIEW_LEDGER],
  };

  it('shows the accounting, then the catalogs, by name only, and nothing else (H04)', async () => {
    renderHome(reportViewer);

    await findTiles(REPORT_VIEWER_TILES);
    const texts = within(page())
      .getAllByRole('listitem')
      .map((tile) => tile.textContent);
    expect(texts).toEqual(REPORT_VIEWER_TILES);
    expect(screen.queryByText(NO_SCREENS)).not.toBeInTheDocument();
  });

  it('opens the screen of each tile (H05)', async () => {
    const { router } = renderHome(reportViewer);

    await openTile('Kế toán');
    expect(router.state.location.pathname).toBe('/ledger');
    expect(await screen.findByRole('heading', { level: 1, name: 'Kế toán' })).toBeVisible();
    expect(await screen.findByRole('heading', { level: 2, name: 'Bút toán nháp' })).toBeVisible();

    await goHome();
    await openTile('Danh mục');
    expect(router.state.location.pathname).toBe('/catalogs');
    expect(await screen.findByRole('heading', { level: 1, name: 'Danh mục' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Hệ thống tài khoản' })).toBeVisible();
  });

  it('keeps only the catalogs once View of FIN-13 is taken (E08)', async () => {
    renderHome({ ...reportViewer, permissions: [VIEW_ACCOUNTS, VIEW_PARTNERS] });

    await findTiles(['Danh mục']);
  });

  it('keeps the catalogs, which still open, once View of FIN-02 is taken (E09)', async () => {
    renderHome({ ...reportViewer, permissions: [VIEW_PARTNERS, VIEW_LEDGER] });

    await findTiles(REPORT_VIEWER_TILES);
    await openTile('Danh mục');
    expect(await screen.findByRole('link', { name: 'Danh bạ đối tác' })).toBeVisible();
  });

  it('keeps only the accounting once View of FIN-02 and FIN-03 are taken (E10)', async () => {
    renderHome({ ...reportViewer, permissions: [VIEW_LEDGER] });

    await findTiles(['Kế toán']);
  });

  it.each([
    { path: '/system/users', api: '*/api/backend/users', body: userPageFixture },
    {
      path: '/system/employees',
      api: '*/api/backend/employees',
      body: {
        items: [employeeListRowFixture],
        meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
      },
    },
  ])('is refused at $path, without a read of the list (R03)', async ({ path, api, body }) => {
    let listReads = 0;
    renderHome({ ...reportViewer, route: path });
    server.use(
      http.get(api, () => {
        listReads += 1;
        return HttpResponse.json(body);
      }),
    );

    expect(await screen.findByRole('dialog')).toHaveTextContent(
      'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    );
    expect(screen.queryByText(userListItemFixture.name)).not.toBeInTheDocument();
    expect(screen.queryByText('Đặng Thu Trang')).not.toBeInTheDocument();
    expect(listReads).toBe(0);
  });
});

describe('home page of Quản trị (FIN-01 UC 4.1 bước 6)', () => {
  const administrator = {
    roles: [roleAt(hoanLongFixture, ECompanyRole.CompanyAdmin)],
    permissions: [VIEW_USERS, VIEW_HR, VIEW_ACCOUNTS, VIEW_PARTNERS],
  };

  it('shows the users, then the companies, and nothing else they may view (H06)', async () => {
    renderHome(administrator);

    await findTiles(ADMIN_TILES);
    const [users, companies] = within(page()).getAllByRole('listitem');
    expect(users).toHaveTextContent(
      /^Người dùngTài khoản đăng nhập, khóa và mở khóa, gán vai trò theo pháp nhân$/,
    );
    expect(companies).toHaveTextContent(
      /^Pháp nhânHoàn Long, Mindra, kế toán trưởng, Được kiêm nhiệm$/,
    );
    expect(screen.queryByText(NO_SCREENS)).not.toBeInTheDocument();
  });

  it('opens the screen of each tile (H07)', async () => {
    const { router } = renderHome(administrator);

    await openTile('Người dùng');
    expect(router.state.location.pathname).toBe('/system/users');
    expect(await screen.findByRole('heading', { level: 1, name: 'Người dùng' })).toBeVisible();
    const userTable = await screen.findByRole('table');
    expect(within(userTable).getByRole('link', { name: userListItemFixture.name })).toBeVisible();

    await goHome();
    // The tab bar of the screen left has a link "Pháp nhân" as well: wait for the tiles.
    await findTiles(ADMIN_TILES);
    await openTile('Pháp nhân');
    expect(router.state.location.pathname).toBe('/system/companies');
    expect(await screen.findByRole('heading', { level: 1, name: 'Pháp nhân' })).toBeVisible();
    const companyTable = await screen.findByRole('table');
    companyPageFixture.items.forEach(({ name }) => {
      expect(within(companyTable).getByRole('link', { name })).toBeVisible();
    });
  });

  it('gives no tile of Quản trị to who holds it at another company only (E12)', async () => {
    renderHome({
      roles: [
        roleAt(mindraFixture, ECompanyRole.CompanyAdmin),
        roleAt(hoanLongFixture, ECompanyRole.Hr),
      ],
      permissions: [VIEW_USERS, VIEW_HR],
    });

    await findTiles(HR_TILES);
  });

  it('shows the tiles of both roles once, in the order of the menu (E13)', async () => {
    renderHome({
      ...administrator,
      roles: [
        roleAt(hoanLongFixture, ECompanyRole.Hr),
        roleAt(hoanLongFixture, ECompanyRole.CompanyAdmin),
      ],
    });

    await findTiles([...ADMIN_TILES, ...HR_TILES]);
  });
});

/** The figures of Hoàn Long: three drafts, and two lines the last run left open. */
const hoanLongOverview: IAccountingOverview = {
  ...accountingOverviewFixture,
  draftCount: 3,
  reconciliation: { ...accountingOverviewFixture.reconciliation, openDiscrepancyCount: 2 },
};

const answerOverview = (overview: IAccountingOverview): void => {
  server.use(http.get(OVERVIEW_URL, () => HttpResponse.json(overview)));
};

const refuseOverview = (status: number, code: EApiErrorCode): void => {
  server.use(
    http.get(OVERVIEW_URL, () =>
      HttpResponse.json({ code, message: 'x', requestId: 'req-13' }, { status }),
    ),
  );
};

/** Answers the figures only once the returned function is called. */
const holdOverview = (overview: IAccountingOverview): (() => void) => {
  let release = (): void => undefined;
  const isReleased = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(OVERVIEW_URL, async () => {
      await isReleased;
      return HttpResponse.json(overview);
    }),
  );
  return release;
};

/** How many times the figures are asked for. */
const countOverviewReads = (): { count: number } => {
  const reads = { count: 0 };
  server.events.on('request:start', ({ request }) => {
    if (request.url.includes('/accounting/overview')) reads.count += 1;
  });
  return reads;
};

const tileTexts = (): (string | null)[] =>
  within(page())
    .getAllByRole('listitem')
    .map((tile) => tile.textContent);

describe('home page of Kế toán and Kế toán trưởng (FIN-01 UC 4.1 bước 6)', () => {
  const chiefAccountant = {
    roles: [roleAt(hoanLongFixture, ECompanyRole.ChiefAccountant)],
    permissions: [VIEW_HR, VIEW_ACCOUNTS, VIEW_PARTNERS, VIEW_LEDGER, CREATE_ENTRIES],
  };
  const hrAndChiefAccountant = {
    ...chiefAccountant,
    roles: [
      roleAt(hoanLongFixture, ECompanyRole.Hr),
      roleAt(hoanLongFixture, ECompanyRole.ChiefAccountant),
    ],
  };

  afterEach(() => {
    server.events.removeAllListeners();
  });

  it.each([
    { name: 'Kế toán', held: [ECompanyRole.Accountant] },
    { name: 'Kế toán trưởng', held: [ECompanyRole.ChiefAccountant] },
    {
      name: 'both, once each (E14)',
      held: [ECompanyRole.Accountant, ECompanyRole.ChiefAccountant],
    },
  ])(
    'shows the drafts, the reconciliation and the two kinds of imports, and nothing else, to $name (H10)',
    async (each) => {
      const roles = each.held.map((role) => roleAt(hoanLongFixture, role));
      renderHome({ ...chiefAccountant, roles });

      await findTiles(ACCOUNTING_TILES);
      expect(screen.queryByText(NO_SCREENS)).not.toBeInTheDocument();
    },
  );

  it('shows the six tiles of who is Nhân sự as well, in the order of the menu (H08)', async () => {
    renderHome(hrAndChiefAccountant);

    await findTiles([...ACCOUNTING_TILES, ...HR_TILES]);
  });

  it('shows the figures in the words of the accounting page (H09)', async () => {
    renderHome(chiefAccountant);
    answerOverview(hoanLongOverview);

    await findTiles(ACCOUNTING_TILES);
    expect(tileTexts()).toEqual([
      'Bút toán nháp3 bút toánBấm để mở thẻ "Bút toán nháp và đã hủy" của Sổ Nhật ký chung',
      'Đối soát2 dòng chênh lệch chưa xử lýLượt đối soát gần nhất: Hằng đêm 28/01/2027 23:00. Bấm để mở Đối soát số dư',
      'Lương nhập bù3 lần nhậpNhập bảng lương các tháng từ 07/2025 tới 12/2026. Bấm để mở danh sách lần nhập',
      'Bút toán nhập bù2 lần nhậpNhập bút toán các kỳ từ 07/2025 tới 12/2026 từ Excel. Bấm để mở danh sách lần nhập',
    ]);
  });

  it('opens the screen of each tile (H09)', async () => {
    const { router } = renderHome(chiefAccountant);

    await openTile('Bút toán nháp');
    expect(router.state.location.pathname).toBe('/ledger/journal/drafts');
    expect(router.state.location.search).toBe('?status=DRAFT');
    expect(
      await screen.findByRole('heading', { level: 2, name: /^Bút toán nháp và đã hủy · / }),
    ).toBeVisible();
    expect(await screen.findByRole('table')).toHaveTextContent('BT-2027-00003');

    await goHome();
    await openTile('Đối soát');
    expect(router.state.location.pathname).toBe('/ledger/reconciliation');
    expect(await screen.findByRole('heading', { level: 1, name: 'Đối soát số dư' })).toBeVisible();
    expect(await screen.findByRole('table', { name: 'Lượt đối soát' })).toBeVisible();
  });

  it.each([
    { action: EPermissionAction.Create },
    { action: EPermissionAction.Post },
    { action: EPermissionAction.AmendPosted },
  ])('shows both kinds of imports to who may $action, and opens each (H11)', async ({ action }) => {
    const { router } = renderHome({
      ...chiefAccountant,
      permissions: [VIEW_LEDGER, composePermissionCode(EAuditModule.Fin13, action)],
    });

    await findTiles(ACCOUNTING_TILES);
    await openTile('Lương nhập bù');
    expect(router.state.location.pathname).toBe('/ledger/payroll-imports');
    expect(await screen.findByRole('heading', { level: 1, name: 'Lương nhập bù' })).toBeVisible();

    await goHome();
    await openTile('Bút toán nhập bù');
    expect(router.state.location.pathname).toBe('/ledger/entry-imports');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bút toán nhập bù' }),
    ).toBeVisible();
  });

  it('leaves both kinds of imports out for who may only view the books (E20)', async () => {
    renderHome({ ...chiefAccountant, permissions: [VIEW_LEDGER] });

    await findTiles(['Bút toán nháp', 'Đối soát']);
  });

  it('keeps the tiles at a company with no draft, no run and no import yet (E15)', async () => {
    renderHome(chiefAccountant);
    answerOverview({
      ...accountingOverviewFixture,
      draftCount: 0,
      reconciliation: { lastRun: null, openDiscrepancyCount: 0 },
      catchUp: null,
      payrollImportCount: 0,
      entryImportCount: 0,
    });

    await findTiles(ACCOUNTING_TILES);
    expect(tileTexts()).toEqual([
      'Bút toán nháp0 bút toánBấm để mở thẻ "Bút toán nháp và đã hủy" của Sổ Nhật ký chung',
      'Đối soát0 dòng chênh lệch chưa xử lýChưa có lượt đối soát nào. Bấm để mở Đối soát số dư',
      'Lương nhập bù0 lần nhậpBấm để mở danh sách lần nhập bảng lương',
      'Bút toán nhập bù0 lần nhậpBấm để mở danh sách lần nhập bút toán',
    ]);
  });

  it('leaves these out, and asks for no figure, once View of FIN-13 is taken (E18)', async () => {
    const reads = countOverviewReads();
    renderHome({ ...hrAndChiefAccountant, permissions: [VIEW_HR, VIEW_ACCOUNTS, VIEW_PARTNERS] });

    await findTiles(HR_TILES);
    expect(isWaiting()).toBe(false);
    expect(within(page()).queryByRole('alert')).not.toBeInTheDocument();
    expect(reads.count).toBe(0);
  });

  it('asks for no figure for a role without these tiles, though it may view FIN-13', async () => {
    const reads = countOverviewReads();
    renderHome({
      roles: [
        roleAt(hoanLongFixture, ECompanyRole.ReportViewer),
        roleAt(mindraFixture, ECompanyRole.ChiefAccountant),
      ],
      permissions: [VIEW_ACCOUNTS, VIEW_LEDGER],
    });

    await findTiles(REPORT_VIEWER_TILES);
    expect(isWaiting()).toBe(false);
    expect(reads.count).toBe(0);
  });

  it('asks for no figure for a user who holds Quản trị anywhere: the backend refuses them', async () => {
    const reads = countOverviewReads();
    renderHome({ ...hrAndChiefAccountant, isAdministrator: true });

    await findTiles(HR_TILES);
    expect(isWaiting()).toBe(false);
    expect(reads.count).toBe(0);
  });

  it('shows the other tiles while the figures load, and a placeholder for these', async () => {
    const release = holdOverview(hoanLongOverview);
    renderHome(hrAndChiefAccountant);

    await findTiles(HR_TILES);
    expect(isWaiting()).toBe(true);
    expect(within(page()).queryByText(/bút toán$/)).not.toBeInTheDocument();

    release();
    await findTiles([...ACCOUNTING_TILES, ...HR_TILES]);
    expect(isWaiting()).toBe(false);
  });

  it('keeps the other tiles when the figures fail, and offers to try again (R04)', async () => {
    renderHome(hrAndChiefAccountant);
    refuseOverview(500, EApiErrorCode.Internal);

    const alert = await within(await screen.findByRole('main')).findByRole('alert');
    expect(alert).toHaveTextContent('Đã có lỗi xảy ra');
    expect(alert).toHaveTextContent('Mã yêu cầu: req-13');
    expect(tileTitles()).toEqual(HR_TILES);
    expect(within(page()).queryByText(/0 bút toán|0 dòng/)).not.toBeInTheDocument();

    answerOverview(hoanLongOverview);
    await userEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    await findTiles([...ACCOUNTING_TILES, ...HR_TILES]);
    expect(within(page()).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('does not pass off figures read before for those that fail now (R04)', async () => {
    renderHome(hrAndChiefAccountant);
    await findTiles([...ACCOUNTING_TILES, ...HR_TILES]);
    await openTile('Nhân viên');
    await screen.findByRole('link', { name: 'Đặng Thu Trang' });

    refuseOverview(500, EApiErrorCode.Internal);
    await goHome();
    await findTiles(HR_TILES);
    expect(within(page()).getByRole('alert')).toHaveTextContent('Đã có lỗi xảy ra');
  });

  it('drops these tiles without an error once the figures are refused (R05)', async () => {
    renderHome(hrAndChiefAccountant);
    await findTiles([...ACCOUNTING_TILES, ...HR_TILES]);
    await openTile('Nhân viên');
    await screen.findByRole('link', { name: 'Đặng Thu Trang' });

    refuseOverview(403, EApiErrorCode.PermissionDenied);
    await goHome();
    await findTiles(HR_TILES);
    expect(isWaiting()).toBe(false);
    expect(within(page()).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('never shows the figures of the company left under the name of the new one (E17)', async () => {
    renderHome({
      ...chiefAccountant,
      roles: [
        roleAt(hoanLongFixture, ECompanyRole.ChiefAccountant),
        roleAt(mindraFixture, ECompanyRole.ChiefAccountant),
      ],
    });
    answerOverview(hoanLongOverview);
    acceptSwitch({
      [mindraFixture.id]: chiefAccountant.permissions,
      [hoanLongFixture.id]: chiefAccountant.permissions,
    });
    expect(await screen.findByText('3 bút toán')).toBeVisible();
    // Every state the page is drawn in under the name of the new company, however short.
    const underNewName: string[] = [];
    const observer = new MutationObserver(() => {
      if (screen.queryByRole('button', { name: /MDR · Mindra/ })) {
        underNewName.push(page().textContent);
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    const release = holdOverview({ ...hoanLongOverview, draftCount: 7 });

    await switchTo(/HL · Hoàn Long/, /Mindra/);
    await screen.findByRole('button', { name: /MDR · Mindra/ });
    await waitFor(() => expect(isWaiting()).toBe(true));
    expect(tileTitles()).toEqual([]);

    release();
    expect(await screen.findByText('7 bút toán')).toBeVisible();
    observer.disconnect();
    expect(underNewName.at(-1)).toContain('7 bút toán');
    expect(underNewName.filter((text) => text.includes('3 bút toán'))).toEqual([]);
  });

  it('drops the imports at a company where the user may only view the books (E17, E20)', async () => {
    renderHome({
      ...chiefAccountant,
      roles: [
        roleAt(hoanLongFixture, ECompanyRole.ChiefAccountant),
        roleAt(mindraFixture, ECompanyRole.ChiefAccountant),
      ],
    });
    acceptSwitch({ [mindraFixture.id]: [VIEW_LEDGER] });
    await findTiles(ACCOUNTING_TILES);

    await switchTo(/HL · Hoàn Long/, /Mindra/);

    await findTiles(['Bút toán nháp', 'Đối soát']);
  });

  it('does not ask for them once View is gone when the tab takes its company back (4.3, 3b)', async () => {
    const { queryClient } = renderHome(chiefAccountant);
    answerOverview(hoanLongOverview);
    expect(await screen.findByText('3 bút toán')).toBeVisible();
    let reads = 0;
    server.use(
      http.get('*/api/backend/accounting/overview', () => {
        reads += 1;
        return HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
      }),
    );
    // Another tab moved the session: a write of this one was refused and said so.
    const removeReader = setWorkingCompanyMoveReader(async () =>
      Promise.resolve({ movedCompany: 'Mindra', tabCompany: 'Hoàn Long' }),
    );
    await learnWorkingCompanyMove();
    removeReader();
    acceptSwitch({ [hoanLongFixture.id]: [VIEW_HR] });

    await switchTo(/HL · Hoàn Long/, /Hoàn Long/);
    await waitFor(() => expect(tileTitles()).not.toContain('Bút toán nháp'));
    await waitFor(() => expect(queryClient.isMutating() + queryClient.isFetching()).toBe(0));

    expect(screen.queryByText('3 bút toán')).not.toBeInTheDocument();
    expect(isSessionElsewhere()).toBe(false);
    expect(reads).toBe(0);
  });

  it('does not ask for the figures at a company that closes the books (TASK-1383)', async () => {
    const { queryClient } = renderHome({
      ...chiefAccountant,
      roles: [
        roleAt(hoanLongFixture, ECompanyRole.ChiefAccountant),
        roleAt(mindraFixture, ECompanyRole.Hr),
      ],
    });
    answerOverview(hoanLongOverview);
    acceptSwitch({ [mindraFixture.id]: [VIEW_HR] });
    expect(await screen.findByText('3 bút toán')).toBeVisible();
    let reads = 0;
    server.use(
      http.get('*/api/backend/accounting/overview', () => {
        reads += 1;
        return HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
      }),
    );

    await switchTo(/HL · Hoàn Long/, /Mindra/);
    await findTiles(HR_TILES);
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    // The server would log a rejected access the user never made (QT-34 h).
    expect(reads).toBe(0);
  });
});

describe('home page without a tile', () => {
  it('shows none once View of FIN-01-HR is taken from Nhân sự (E02)', async () => {
    const { queryClient } = renderHome({ permissions: [VIEW_USERS] });

    await waitForRoles(queryClient);
    expect(tileTitles()).toEqual([]);
  });

  it('keeps the sentence of 6b for Thủ quỹ, with no empty grid and no error (E04)', async () => {
    const { queryClient } = renderHome({
      roles: [roleAt(hoanLongFixture, ECompanyRole.Cashier)],
      permissions: [],
    });

    await waitForRoles(queryClient);
    expect(within(page()).getByText(NO_SCREENS)).toHaveTextContent('Hoàn Long');
    expect(within(page()).queryByRole('list')).not.toBeInTheDocument();
    expect(within(page()).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('gives Tổng giám đốc none, though they may view the same screens (E05)', async () => {
    const { queryClient } = renderHome({ roles: [roleAt(hoanLongFixture, ECompanyRole.Ceo)] });

    await waitForRoles(queryClient);
    expect(tileTitles()).toEqual([]);
    expect(within(page()).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('gives Người lập phiếu no catalogs, though they may view them (E11)', async () => {
    const { queryClient } = renderHome({
      roles: [roleAt(hoanLongFixture, ECompanyRole.Requester)],
      permissions: [VIEW_ACCOUNTS, VIEW_PARTNERS],
    });

    await waitForRoles(queryClient);
    expect(tileTitles()).toEqual([]);
  });

  it('gives Quản lý no tile and no sentence of 6b once View of FIN-13 is added (E19)', async () => {
    const { queryClient } = renderHome({
      roles: [roleAt(hoanLongFixture, ECompanyRole.Manager)],
      permissions: [VIEW_ACCOUNTS, VIEW_PARTNERS, VIEW_LEDGER],
    });

    await waitForRoles(queryClient);
    expect(tileTitles()).toEqual([]);
    expect(screen.queryByText(NO_SCREENS)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kế toán' })).toHaveAttribute('href', '/ledger');
  });
});

describe('home page after a change of the working company (E01)', () => {
  const roles = [
    roleAt(hoanLongFixture, ECompanyRole.Hr),
    roleAt(mindraFixture, ECompanyRole.Cashier),
  ];

  it('follows the roles held at the new company, there and back', async () => {
    renderHome({ roles });
    acceptSwitch({ [hoanLongFixture.id]: [VIEW_HR] });
    await findTiles(HR_TILES);

    await switchTo(/HL · Hoàn Long/, /Mindra/);
    expect(await within(page()).findByText(NO_SCREENS)).toHaveTextContent('Mindra');
    await waitFor(() => expect(isWaiting()).toBe(false));
    expect(tileTitles()).toEqual([]);

    await switchTo(/MDR · Mindra/, /Hoàn Long/);
    await findTiles(HR_TILES);
    expect(screen.queryByText(NO_SCREENS)).not.toBeInTheDocument();
  });

  it('never shows the tiles of the company left, even where its screens may be viewed', async () => {
    renderHome({ roles });
    acceptSwitch({ [mindraFixture.id]: [VIEW_HR] });
    await findTiles(HR_TILES);
    const release = holdProfile(roles);

    await switchTo(/HL · Hoàn Long/, /Mindra/);
    await screen.findByRole('button', { name: /MDR · Mindra/ });
    expect(tileTitles()).toEqual([]);
    await waitFor(() => expect(isWaiting()).toBe(true));
    expect(tileTitles()).toEqual([]);

    release();
    await waitFor(() => expect(isWaiting()).toBe(false));
    expect(tileTitles()).toEqual([]);
  });
});

describe('home page while the roles cannot be read', () => {
  it('offers to try again, with the id of the request, and shows no tile (R01)', async () => {
    renderHome();
    server.use(
      http.get(
        PROFILE_URL,
        () =>
          HttpResponse.json(
            { code: EApiErrorCode.Internal, message: 'x', requestId: 'req-9' },
            { status: 500 },
          ),
        { once: true },
      ),
    );

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Đã có lỗi xảy ra');
    expect(alert).toHaveTextContent('Mã yêu cầu: req-9');
    expect(tileTitles()).toEqual([]);

    await userEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    await findTiles(HR_TILES);
    expect(within(page()).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a placeholder, neither a tile nor the sentence of 6b, until they are here (R02)', async () => {
    renderHome();
    const release = holdProfile([roleAt(hoanLongFixture, ECompanyRole.Hr)]);

    await screen.findByRole('heading', { level: 1, name: 'Finny' });
    expect(isWaiting()).toBe(true);
    expect(tileTitles()).toEqual([]);
    expect(screen.queryByText(NO_SCREENS)).not.toBeInTheDocument();

    release();
    await findTiles(HR_TILES);
    expect(isWaiting()).toBe(false);
  });
});
