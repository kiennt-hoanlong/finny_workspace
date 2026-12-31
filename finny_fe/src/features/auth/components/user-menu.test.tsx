import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { useUnsavedChanges } from '@/lib';
import { renderWithProviders, server, sessionUserFixture } from '@/test-utils';
import { MenuItem } from '@mindra-ui';

import { UserMenu } from './user-menu';

const ASK = 'Dữ liệu chưa lưu sẽ mất. Vẫn đăng xuất?';

const DirtyForm = () => {
  useUnsavedChanges(true);
  return null;
};

const signInAs = (name: string): void => {
  server.use(
    http.get('*/api/backend/auth/me', () => HttpResponse.json({ ...sessionUserFixture, name })),
  );
};

describe('UserMenu', () => {
  it('shows the initials of the first and last words of the name', async () => {
    signInAs('Nguyễn Văn Bình');
    renderWithProviders(<UserMenu />, { locale: 'vi' });

    expect(
      await screen.findByRole('button', { name: 'Tài khoản Nguyễn Văn Bình' }),
    ).toHaveTextContent('NB');
  });

  it('carries a count on the button and in its name, never beside the name in the menu', async () => {
    signInAs('Trần An');
    renderWithProviders(<UserMenu badge={{ count: 3, label: '3 đề nghị' }} />, { locale: 'vi' });

    const button = await screen.findByRole('button', { name: 'Tài khoản Trần An, 3 đề nghị' });
    expect(button).toHaveTextContent(/^TA3$/);
    await userEvent.click(button);
    expect(within(screen.getByRole('menu')).getByText('Trần An')).toBeInTheDocument();
    expect(screen.getByRole('menu')).not.toHaveTextContent('3');
  });

  it('opens the name of the user and logs out from the menu', async () => {
    signInAs('Trần An');
    server.use(http.post('*/api/auth/logout', () => new HttpResponse(null, { status: 204 })));
    const { router } = renderWithProviders(<UserMenu />, { locale: 'vi', route: '/catalogs' });

    await userEvent.click(await screen.findByRole('button', { name: 'Tài khoản Trần An' }));
    const menu = screen.getByRole('menu', { name: 'Tài khoản Trần An' });
    expect(menu).toHaveTextContent('Trần An');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Đăng xuất' }));

    // Nothing unsaved: no question (E19).
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });

  describe('when the logout could not be logged (FIN-21 UC 4.1, E1)', () => {
    const E1 = 'Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại';
    const refuse = (): void => {
      server.use(
        http.post('*/api/auth/logout', () =>
          HttpResponse.json({ code: EApiErrorCode.AuditLogWriteFailed }, { status: 500 }),
        ),
      );
    };
    const pressLogout = async (): Promise<void> => {
      await userEvent.click(await screen.findByRole('button', { name: 'Tài khoản Trần An' }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }));
    };

    it('keeps the user where they are, signed in, and says why', async () => {
      signInAs('Trần An');
      refuse();
      const { router, queryClient } = renderWithProviders(<UserMenu />, {
        locale: 'vi',
        route: '/catalogs',
      });

      await pressLogout();

      expect(await screen.findByRole('dialog', { name: E1 })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/catalogs');
      // Back must not say that the session ended (TASK-1341): it did not.
      expect(queryClient.getQueryData(['auth', 'session-end'])).toBeUndefined();
      expect(queryClient.getQueryData(['auth', 'session'])).toMatchObject({ name: 'Trần An' });
    });

    it('closes the sentence and logs out at the next press', async () => {
      signInAs('Trần An');
      refuse();
      const { router } = renderWithProviders(<UserMenu />, { locale: 'vi', route: '/catalogs' });
      await pressLogout();
      await userEvent.click(
        within(await screen.findByRole('dialog', { name: E1 })).getByRole('button', {
          name: 'Đóng',
        }),
      );
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      server.use(http.post('*/api/auth/logout', () => new HttpResponse(null, { status: 204 })));

      await pressLogout();

      await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    });

    it('does not say it again once read, to a menu mounted afresh (L-026)', async () => {
      const Remounted = () => {
        const [round, setRound] = useState(0);
        return (
          <>
            <button onClick={() => setRound(round + 1)} type="button">
              remount
            </button>
            <UserMenu key={round} />
          </>
        );
      };
      signInAs('Trần An');
      refuse();
      renderWithProviders(<Remounted />, { locale: 'vi', route: '/catalogs' });
      await pressLogout();
      await userEvent.click(
        within(await screen.findByRole('dialog', { name: E1 })).getByRole('button', {
          name: 'Đóng',
        }),
      );
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

      await userEvent.click(screen.getByRole('button', { name: 'remount' }));

      expect(await screen.findByRole('button', { name: 'Tài khoản Trần An' })).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('does not say it to a menu mounted later when nobody closed it: the session ended another way', async () => {
      const Mounted = () => {
        const [isShown, setIsShown] = useState(true);
        return (
          <>
            <button onClick={() => setIsShown(!isShown)} type="button">
              toggle
            </button>
            {isShown ? <UserMenu /> : null}
          </>
        );
      };
      signInAs('Trần An');
      refuse();
      renderWithProviders(<Mounted />, { locale: 'vi', route: '/catalogs' });
      await pressLogout();
      await screen.findByRole('dialog', { name: E1 });

      await userEvent.click(screen.getByRole('button', { name: 'toggle', hidden: true }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      await userEvent.click(screen.getByRole('button', { name: 'toggle' }));

      expect(await screen.findByRole('button', { name: 'Tài khoản Trần An' })).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('does not say it after a later logout went through', async () => {
      signInAs('Trần An');
      refuse();
      const { queryClient } = renderWithProviders(<UserMenu />, {
        locale: 'vi',
        route: '/catalogs',
      });
      await pressLogout();
      await screen.findByRole('dialog', { name: E1 });
      await userEvent.keyboard('{Escape}');
      server.use(http.post('*/api/auth/logout', () => new HttpResponse(null, { status: 204 })));
      await pressLogout();
      await waitFor(() => expect(queryClient.getQueryData(['auth', 'session-end'])).toBeDefined());

      // Whoever logs in next in this tab finds no failed logout left to tell of.
      const failed = queryClient
        .getMutationCache()
        .findAll({ mutationKey: ['auth', 'logout'], status: 'error' });
      expect(failed).toEqual([]);
    });

    it('says it in English', async () => {
      signInAs('Trần An');
      refuse();
      renderWithProviders(<UserMenu />, { locale: 'en', route: '/catalogs' });

      await userEvent.click(await screen.findByRole('button', { name: /Trần An/ }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));

      expect(
        await screen.findByRole('dialog', {
          name: 'The audit log could not be written, so the action was not carried out. Please try again',
        }),
      ).toBeInTheDocument();
    });
  });

  describe('with unsaved input in a form (v2.39, logout step 3)', () => {
    const renderWithDirtyForm = () => {
      signInAs('Trần An');
      const loggedOut = vi.fn();
      server.use(
        http.post('*/api/auth/logout', () => {
          loggedOut();
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const view = renderWithProviders(
        <>
          <DirtyForm />
          <UserMenu />
        </>,
        { locale: 'vi', route: '/catalogs' },
      );
      return { ...view, loggedOut };
    };
    const askToLogOut = async (): Promise<HTMLElement> => {
      await userEvent.click(await screen.findByRole('button', { name: 'Tài khoản Trần An' }));
      const menu = screen.getByRole('menu', { name: 'Tài khoản Trần An' });
      await userEvent.click(within(menu).getByRole('menuitem', { name: 'Đăng xuất' }));
      return screen.getByRole('dialog', { name: ASK });
    };

    it('asks first, and stays logged in on "Ở lại" (H20)', async () => {
      const { router, loggedOut } = renderWithDirtyForm();
      const dialog = await askToLogOut();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Ở lại' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(loggedOut).not.toHaveBeenCalled();
      expect(router.state.location.pathname).toBe('/catalogs');
    });

    it('logs out on "Vẫn đăng xuất" (H21)', async () => {
      const { router, loggedOut } = renderWithDirtyForm();
      const dialog = await askToLogOut();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Vẫn đăng xuất' }));

      await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
      expect(loggedOut).toHaveBeenCalledTimes(1);
    });
  });

  it('opens the profile page from the menu, above the logout (FIN-01 UC 4.2)', async () => {
    signInAs('Trần An');
    const { router } = renderWithProviders(<UserMenu />, { locale: 'vi', route: '/catalogs' });

    await userEvent.click(await screen.findByRole('button', { name: 'Tài khoản Trần An' }));
    const items = within(screen.getByRole('menu')).getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Hồ sơ của tôi', 'Đăng xuất']);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Hồ sơ của tôi' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/profile'));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it.each([
    ['who resigned (H49)', { hasResigned: true }],
    ['without a role at any company (H61)', { hasResigned: false, activeCompany: null }],
  ])('leaves out what other features add for someone %s', async (_who, state) => {
    const added = vi.fn();
    const AddedItem = () => {
      added();
      return <MenuItem>Added</MenuItem>;
    };
    server.use(
      http.get('*/api/backend/auth/me', () =>
        HttpResponse.json({ ...sessionUserFixture, name: 'Trần An', ...state }),
      ),
    );
    renderWithProviders(
      <UserMenu>
        <AddedItem />
      </UserMenu>,
      { locale: 'vi', route: '/profile' },
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Tài khoản Trần An' }));
    const items = within(screen.getByRole('menu')).getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Hồ sơ của tôi', 'Đăng xuất']);
    // Not even mounted: such an item reads its own data.
    expect(added).not.toHaveBeenCalled();
  });

  it('renders nothing for a guest', async () => {
    server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json({}, { status: 401 })));
    const { queryClient } = renderWithProviders(<UserMenu />, { locale: 'vi' });

    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
