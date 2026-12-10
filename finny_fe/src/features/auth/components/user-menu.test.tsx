import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { UserMenu } from './user-menu';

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

  it('opens the name of the user and logs out from the menu', async () => {
    signInAs('Trần An');
    server.use(http.post('*/api/auth/logout', () => new HttpResponse(null, { status: 204 })));
    const { router } = renderWithProviders(<UserMenu />, { locale: 'vi', route: '/catalogs' });

    await userEvent.click(await screen.findByRole('button', { name: 'Tài khoản Trần An' }));
    const menu = screen.getByRole('menu', { name: 'Tài khoản Trần An' });
    expect(menu).toHaveTextContent('Trần An');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Đăng xuất' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });

  it('renders nothing for a guest', async () => {
    server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json({}, { status: 401 })));
    const { queryClient } = renderWithProviders(<UserMenu />, { locale: 'vi' });

    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
