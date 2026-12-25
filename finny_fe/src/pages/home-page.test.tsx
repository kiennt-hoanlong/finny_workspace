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
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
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

import type { IDepartmentTree, IProfileRole, IWorkingCompany } from '@finny/shared';

const PROFILE_URL = '*/api/backend/me/profile';
const VIEW_HR = composePermissionCode(EAuditModule.Fin01Hr, EPermissionAction.View);
const VIEW_USERS = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
const VIEW_ACCOUNTS = composePermissionCode(EAuditModule.Fin02, EPermissionAction.View);
const VIEW_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);
const VIEW_LEDGER = composePermissionCode(EAuditModule.Fin13, EPermissionAction.View);
const ADMIN_TILES = ['Người dùng', 'Pháp nhân'];
const HR_TILES = ['Phòng ban', 'Nhân viên'];
const REPORT_VIEWER_TILES = ['Kế toán', 'Danh mục'];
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
  route?: string;
}

/** The whole app, signed in by default as Nhân sự at Hoàn Long. */
const renderHome = ({
  roles = [roleAt(hoanLongFixture, ECompanyRole.Hr)],
  permissions = [VIEW_HR],
  activeCompany = hoanLongFixture,
  route = '/',
}: IRenderHomeOptions = {}) => {
  stubViewportWidth(1440);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany, permissions }),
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

    expect(await within(await screen.findByRole('main')).findByRole('alert')).toHaveTextContent(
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
