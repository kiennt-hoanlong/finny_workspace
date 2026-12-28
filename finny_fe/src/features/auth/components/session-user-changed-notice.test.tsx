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
});
