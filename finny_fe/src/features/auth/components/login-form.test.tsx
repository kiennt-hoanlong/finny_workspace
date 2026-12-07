import { EApiErrorCode } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { renderWithProviders, server } from '@/test-utils';

import { LoginForm } from './login-form';

const user = { id: 'demo-user', name: 'Demo User', email: 'demo@example.com', role: 'USER' };

const fillAndSubmit = async (email: string, password: string): Promise<void> => {
  await userEvent.type(screen.getByLabelText('Email'), email);
  await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
};

/** Makes the login fail the way `response` says, then submits valid credentials. */
const submitAgainst = async (response: () => Response): Promise<void> => {
  server.use(http.post('*/auth/login', response));
  renderWithProviders(<LoginForm />);
  await fillAndSubmit('demo@example.com', 'password123');
};

describe('LoginForm', () => {
  it('validates on the client before calling the backend', async () => {
    renderWithProviders(<LoginForm />);
    await fillAndSubmit('not-an-email', 'short');
    expect(await screen.findByText('Invalid email address')).toBeInTheDocument();
  });

  it('posts credentials to the backend and returns to ?next', async () => {
    let receivedBody: unknown = null;
    server.use(
      http.post('*/auth/login', async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json({ user });
      }),
    );
    const { router } = renderWithProviders(<LoginForm />, { route: '/login?next=/products/new' });
    await fillAndSubmit('demo@example.com', 'password123');
    await waitFor(() => expect(router.state.location.pathname).toBe('/products/new'));
    expect(receivedBody).toEqual({ email: 'demo@example.com', password: 'password123' });
  });

  it('shows the backend error for wrong credentials', async () => {
    await submitAgainst(() =>
      HttpResponse.json({ code: EApiErrorCode.InvalidCredentials }, { status: 401 }),
    );
    expect(await screen.findByText('Incorrect email or password')).toBeInTheDocument();
  });

  it('reads a 401 without a code (a proxy in between) as wrong credentials', async () => {
    await submitAgainst(() => HttpResponse.json({}, { status: 401 }));
    expect(await screen.findByText('Incorrect email or password')).toBeInTheDocument();
  });

  it('tells a locked-out visitor how long to wait', async () => {
    await submitAgainst(() =>
      HttpResponse.json(
        { code: EApiErrorCode.LoginLocked, retryAfterSeconds: 870 },
        { status: 429 },
      ),
    );
    expect(
      await screen.findByText('Too many failed attempts. Try again in 15 min.'),
    ).toBeInTheDocument();
  });

  it('does not blame the credentials when the rate limit is hit', async () => {
    await submitAgainst(() =>
      HttpResponse.json({ code: EApiErrorCode.RateLimited }, { status: 429 }),
    );
    expect(
      await screen.findByText('Too many attempts. Please try again later.'),
    ).toBeInTheDocument();
  });

  it.each([
    ['the server fails', () => HttpResponse.json({}, { status: 502 })],
    ['the network fails', () => HttpResponse.error()],
    ['the response has an unexpected shape', () => HttpResponse.json({ user: { id: 1 } })],
  ])('asks to try again when %s', async (_case, response) => {
    await submitAgainst(response);
    expect(
      await screen.findByText("Can't log in right now. Please try again."),
    ).toBeInTheDocument();
  });
});
