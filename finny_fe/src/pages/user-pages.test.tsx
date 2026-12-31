import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
  EUserAccountStatus,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import { hasUnsavedChanges, makeQueryClient } from '@/lib';
import {
  mindraFixture,
  server,
  sessionUserFixture,
  stubViewportWidth,
  userDetailFixture,
  userListItemFixture,
  userLockResultFixture,
  userPageFixture,
} from '@/test-utils';

import { routes } from '../router';

import type { IUserActions, IUserDetail } from '@finny/shared';

const code = (action: EPermissionAction): string =>
  composePermissionCode(EAuditModule.Fin01, action);
const VIEW = code(EPermissionAction.View);
const CREATE = code(EPermissionAction.Create);
const FORBIDDEN = 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên';
const NO_ACTIONS = {
  canEdit: false,
  canChangeEmail: false,
  canReissuePassword: false,
  canLock: false,
  canUnlock: false,
  isUnlockByDocumentOnly: false,
  canRemoveTempLock: false,
  canEmergencyLock: false,
  canEndSessions: false,
};

/** The whole app at `route`, on a desktop, for a user holding `permissions` at Mindra. */
const renderApp = (
  route: string,
  permissions: string[],
  activeCompany = mindraFixture,
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  }),
) => {
  stubViewportWidth(1440);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany, permissions }),
    ),
    http.get('*/api/backend/auth/companies', () => HttpResponse.json([mindraFixture])),
  );
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
};

const findCurrentModule = async (): Promise<HTMLElement> =>
  within(await screen.findByRole('navigation', { name: 'Menu chính' })).findByRole('link', {
    current: 'page',
  });

describe('user pages', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the list inside the frame, with "Hệ thống" marked in the side menu (H01)', async () => {
    renderApp('/system/users', [VIEW]);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Người dùng' }),
    ).toBeInTheDocument();
    expect(await findCurrentModule()).toHaveTextContent('Hệ thống');
    expect(screen.getByText('Tại Mindra')).toBeInTheDocument();
    const table = await screen.findByRole('table');
    expect(within(table).getByRole('link', { name: userListItemFixture.name })).toBeInTheDocument();
    const breadcrumb = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(within(breadcrumb).getByText('Người dùng')).toHaveAttribute('aria-current', 'page');
    await waitFor(() => expect(document.title).toContain('Người dùng'));
  });

  it.each([
    [[VIEW, CREATE], /^Chưa có dữ liệuThêm người dùng$/],
    [[VIEW], /^Chưa có dữ liệu$/],
  ])(
    'offers to add to an empty list with the cell only: %j (H68, TASK-1570)',
    async (cells, text) => {
      server.use(
        http.get('*/api/backend/users', () =>
          HttpResponse.json({ items: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } }),
        ),
      );
      renderApp('/system/users', cells);

      expect((await screen.findByText('Chưa có dữ liệu')).parentElement).toHaveTextContent(text);
    },
  );

  it('US-01 R34 (FIN-02): says the connection was lost, and "Tải lại" reads the users again', async () => {
    server.use(http.get('*/api/backend/users', () => HttpResponse.error(), { once: true }));
    renderApp('/system/users', [VIEW]);

    expect(
      await screen.findByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('leads from "Hệ thống" of the side menu to its overview, and from the tile to the list', async () => {
    const router = renderApp('/', [VIEW]);
    const menu = await screen.findByRole('navigation', { name: 'Menu chính' });

    await userEvent.click(await within(menu).findByRole('link', { name: 'Hệ thống' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/system'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Hệ thống' })).toBeInTheDocument();
    expect(await findCurrentModule()).toHaveTextContent('Hệ thống');

    await userEvent.click(screen.getByRole('link', { name: 'Mở Người dùng' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/system/users'));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Người dùng' }),
    ).toBeInTheDocument();
  });

  it('offers no "Thêm người dùng" while the working company is inactive (QT-16.2)', async () => {
    renderApp('/system/users', [VIEW, CREATE], { ...mindraFixture, isActive: false });
    await screen.findByRole('table');
    expect(screen.queryByRole('button', { name: 'Thêm người dùng' })).not.toBeInTheDocument();
  });

  it('opens the account of a row (UC 4.4, step 2)', async () => {
    const router = renderApp('/system/users', [VIEW]);
    const table = await screen.findByRole('table');

    await userEvent.click(within(table).getByRole('link', { name: userListItemFixture.name }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/system/users/${userListItemFixture.id}`),
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: userDetailFixture.name }),
    ).toBeInTheDocument();
    expect(await findCurrentModule()).toHaveTextContent('Hệ thống');
  });

  it('offers "Thêm người dùng" only with the Create permission (C1b, R14)', async () => {
    renderApp('/system/users', [VIEW]);
    await screen.findByRole('table');
    expect(screen.queryByRole('button', { name: 'Thêm người dùng' })).not.toBeInTheDocument();
  });

  it('adds a user in a dialog over the list, then opens the roles of the new account (H04, H61)', async () => {
    const router = renderApp('/system/users', [VIEW, CREATE]);

    await userEvent.click(await screen.findByRole('button', { name: 'Thêm người dùng' }));
    expect(screen.getByRole('dialog', { name: 'Thêm người dùng' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/system/users');
    expect(screen.getByRole('heading', { level: 1, name: 'Người dùng' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Email'), 'qc@mindra.vn');
    await userEvent.type(screen.getByLabelText('Họ và tên'), 'Trưởng bộ phận QC');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    const result = await screen.findByRole('dialog', { name: 'Đã thêm tài khoản' });
    expect(router.state.location.pathname).toBe('/system/users');
    await userEvent.click(within(result).getByRole('button', { name: 'Gán vai trò' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/system/users/${userDetailFixture.id}`),
    );
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Vai trò theo pháp nhân' })).toHaveFocus(),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('goes back to the list, read again, on Esc after adding, and starts the next form empty (H62)', async () => {
    renderApp('/system/users', [VIEW, CREATE]);
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm người dùng' }));
    await userEvent.type(screen.getByLabelText('Email'), 'moi@mindra.vn');
    await userEvent.type(screen.getByLabelText('Họ và tên'), 'Người mới');
    server.use(
      http.get('*/api/backend/users', () =>
        HttpResponse.json({
          ...userPageFixture,
          items: [{ ...userListItemFixture, id: 'u-moi', name: 'Người mới' }],
        }),
      ),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    fireEvent(
      await screen.findByRole('dialog', { name: 'Đã thêm tài khoản' }),
      new Event('cancel', { cancelable: true }),
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const table = await screen.findByRole('table');
    expect(await within(table).findByRole('link', { name: 'Người mới' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Thêm người dùng' }));
    expect(screen.getByLabelText('Email')).toHaveValue('');
  });

  it('closes the add dialog on "Hủy" and stays on the list', async () => {
    const router = renderApp('/system/users', [VIEW, CREATE]);
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm người dùng' }));
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/system/users');
  });

  describe('leaving the form with typed data (mục 6 dòng 19 g; TASK-1424)', () => {
    const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
    const PATH = `/system/users/${userDetailFixture.id}`;
    const phone = async () => screen.findByLabelText('Số điện thoại');

    /** The profile, the account, then the profile again and Back: both ways lead somewhere. */
    const openEdit = async () => {
      server.use(
        http.get('*/api/backend/users/:id', () =>
          HttpResponse.json({
            ...userDetailFixture,
            actions: { ...userDetailFixture.actions, canEdit: true },
          }),
        ),
      );
      const router = renderApp('/profile', [VIEW, code(EPermissionAction.Update)]);
      await screen.findByRole('heading', { level: 1, name: 'Hồ sơ của tôi' });
      await act(async () => router.navigate(PATH));
      await act(async () => router.navigate('/profile'));
      await act(async () => router.navigate(-1));
      await userEvent.click(await screen.findByRole('button', { name: 'Sửa' }));
      await userEvent.clear(await phone());
      await userEvent.type(await phone(), '0987 111 222');
      return router;
    };
    const answer = async (name: string): Promise<void> => {
      const question = await screen.findByRole('dialog', { name: LEAVE });
      await userEvent.click(within(question).getByRole('button', { name }));
    };

    it.each([
      ['Back', -1, 'H51'],
      ['Forward', 1, 'H52'],
    ])('%s asks; "Ở lại" keeps the form, "Vẫn rời đi" leaves (%s, %s)', async (_, delta) => {
      const router = await openEdit();

      await act(async () => router.navigate(delta));
      await answer('Ở lại');

      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument(),
      );
      expect(router.state.location.pathname).toBe(PATH);
      expect(await phone()).toHaveValue('0987 111 222');

      await act(async () => router.navigate(delta));
      await answer('Vẫn rời đi');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Hồ sơ của tôi' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/profile');
      expect(hasUnsavedChanges()).toBe(false);
    });

    it('F5 shows the warning of the browser, only while something is typed (H53)', async () => {
      const isHeld = (): boolean =>
        !fireEvent(window, new Event('beforeunload', { cancelable: true }));
      await openEdit();
      expect(isHeld()).toBe(true);

      await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
      await answer('Vẫn rời đi');

      expect(screen.queryByLabelText('Số điện thoại')).not.toBeInTheDocument();
      expect(isHeld()).toBe(false);
    });

    it('"Hủy" and Esc of "Thêm người dùng" ask once an email is typed, not before (H54)', async () => {
      renderApp('/system/users', [VIEW, CREATE]);
      const add = await screen.findByRole('button', { name: 'Thêm người dùng' });
      await userEvent.click(add);
      await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
      expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();

      await userEvent.click(add);
      await userEvent.type(await screen.findByLabelText('Email'), 'qc@mindra.vn');
      await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
      await answer('Ở lại');
      expect(screen.getByLabelText('Email')).toHaveValue('qc@mindra.vn');

      fireEvent(
        screen.getByRole('dialog', { name: 'Thêm người dùng' }),
        new Event('cancel', { cancelable: true }),
      );
      await answer('Vẫn rời đi');
      expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    });
  });

  it('keeps the list from someone without View on FIN-01 (R15)', async () => {
    renderApp('/system/users', []);
    expect(await screen.findByText(FORBIDDEN)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('has nothing to offer under "Hệ thống" to someone without View on FIN-01', async () => {
    renderApp('/system', []);
    expect(await screen.findByText(FORBIDDEN)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Mở Người dùng' })).not.toBeInTheDocument();
  });

  it('lets a CEO without FIN-01 permissions open an administrator, with "Khóa khẩn" only (H19)', async () => {
    server.use(
      http.get('*/api/backend/users/:id', () =>
        HttpResponse.json({
          ...userDetailFixture,
          actions: { ...NO_ACTIONS, canEmergencyLock: true },
        }),
      ),
    );
    renderApp(`/system/users/${userDetailFixture.id}`, []);

    expect(
      await screen.findByRole('heading', { level: 1, name: userDetailFixture.name }),
    ).toBeInTheDocument();
    const actions = screen.getByRole('group', { name: 'Thao tác trên tài khoản' });
    expect(
      within(actions)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Khóa khẩn']);
    expect(within(actions).queryByRole('link')).not.toBeInTheDocument();
  });

  describe('coming back to an account with Back (lesson L-004)', () => {
    /** The app with its own query client, whose data stays fresh for a minute. */
    const openAccount = async (account: IUserDetail, permissions: string[]) => {
      let current = account;
      server.use(http.get('*/api/backend/users/:id', () => HttpResponse.json(current)));
      const router = renderApp('/system/users', permissions, mindraFixture, makeQueryClient());
      const table = await screen.findByRole('table');
      await userEvent.click(within(table).getByRole('link', { name: userListItemFixture.name }));
      await screen.findByRole('heading', { level: 1, name: account.name });
      return {
        setAccount: (next: IUserDetail) => {
          current = next;
        },
        leaveAndComeBack: async () => {
          await router.navigate('/system/users');
          // Not just any table: the account has one too, and stays until the list takes its place.
          await screen.findByRole('heading', { level: 1, name: 'Người dùng' });
          await router.navigate(-1);
          await screen.findByRole('heading', { level: 1, name: account.name });
        },
      };
    };
    const accountWith = (
      actions: Partial<IUserActions>,
      status: EUserAccountStatus,
    ): IUserDetail => ({ ...userDetailFixture, status, actions: { ...NO_ACTIONS, ...actions } });

    it('shows the account locked, without "Khóa khẩn", after an emergency lock (H32)', async () => {
      const { setAccount, leaveAndComeBack } = await openAccount(
        accountWith({ canEmergencyLock: true }, EUserAccountStatus.Active),
        [VIEW],
      );
      server.use(
        http.post('*/api/backend/users/:id/emergency-lock', () => {
          setAccount(accountWith({}, EUserAccountStatus.Locked));
          return HttpResponse.json(userLockResultFixture);
        }),
      );
      await userEvent.click(screen.getByRole('button', { name: 'Khóa khẩn' }));
      const dialog = within(screen.getByRole('dialog'));
      await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'password123');
      await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));
      await screen.findByText(`Đã khóa khẩn tài khoản ${userDetailFixture.name}`);

      await leaveAndComeBack();

      // The page reads the account again as it shows: the answer is what this waits for.
      expect(await screen.findByText('Đã khóa')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Khóa khẩn' })).not.toBeInTheDocument();
    });

    it('reads the account again, though it was read a moment ago: someone else locked it (E21)', async () => {
      const { setAccount, leaveAndComeBack } = await openAccount(
        accountWith({ canUnlock: true }, EUserAccountStatus.Locked),
        [VIEW],
      );
      setAccount(accountWith({ isUnlockByDocumentOnly: true }, EUserAccountStatus.Locked));

      await leaveAndComeBack();

      expect(
        await screen.findByText(
          'Tài khoản này do Tổng giám đốc khóa khẩn. Chỉ mở được theo văn bản của Tổng giám đốc',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Mở khóa' })).not.toBeInTheDocument();
    });
  });

  it('says so when the backend refuses the account (R15)', async () => {
    server.use(
      http.get('*/api/backend/users/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );
    renderApp(`/system/users/${userDetailFixture.id}`, []);
    expect(await screen.findByText(FORBIDDEN)).toBeInTheDocument();
  });

  it('says the page does not exist for an unknown account', async () => {
    server.use(
      http.get('*/api/backend/users/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.NotFound }, { status: 404 }),
      ),
    );
    renderApp('/system/users/u-none', [VIEW]);
    expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
  });
});
