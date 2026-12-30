import { EApiErrorCode } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import { renderWithProviders, server } from '@/test-utils';

import { SessionUserChangedNotice } from './session-user-changed-notice';

describe('SessionUserChangedNotice', () => {
  it('says that the session ended and offers the two ways out, in English too (E19)', () => {
    renderWithProviders(<SessionUserChangedNotice />, { locale: 'en' });

    expect(screen.getByRole('status')).toHaveTextContent(
      'Your session has ended. Please log in again',
    );
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Log in',
      'Log out',
    ]);
  });

  it('holds both while the logout is on its way, so that a login cannot be undone by it', async () => {
    server.use(
      http.post('*/api/auth/logout', async () => {
        await delay(50);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = renderWithProviders(<SessionUserChangedNotice />, { route: '/catalogs' });

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));

    expect(screen.getByRole('button', { name: 'Log in' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeDisabled();
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });

  it('stays and says why when the logout could not be logged (FIN-21 UC 4.1, E1)', async () => {
    server.use(
      http.post('*/api/auth/logout', () =>
        HttpResponse.json({ code: EApiErrorCode.AuditLogWriteFailed }, { status: 500 }),
      ),
    );
    const { router } = renderWithProviders(<SessionUserChangedNotice />, {
      locale: 'vi',
      route: '/catalogs',
    });

    await userEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));

    expect(
      await screen.findByRole('dialog', {
        name: 'Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại',
      }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/catalogs');
  });
});
