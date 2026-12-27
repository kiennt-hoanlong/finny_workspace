import { EApiErrorCode } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, useLocation } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { z } from 'zod';

import { apiClient } from '@/lib';
import { server, sessionUserFixture } from '@/test-utils';

import { RequireAuth } from './components/require-auth';
import { useLogoutMutation } from './hooks';
import { authKeys } from './queries';
import { useSessionEndRedirect } from './use-session-end';

const { InvalidRefreshToken, SessionEndedByRoleChange, Unauthenticated } = EApiErrorCode;
const EMAIL = sessionUserFixture.email;

const Root = () => {
  useSessionEndRedirect();
  return <Outlet />;
};

const Page = () => {
  const { mutate } = useLogoutMutation();
  return (
    <button onClick={() => mutate()} type="button">
      log out
    </button>
  );
};

const LoginProbe = () => {
  const { search, state } = useLocation();
  const reason = new URLSearchParams(search).get('reason') ?? 'none';
  const email = z.object({ email: z.string() }).safeParse(state);
  return (
    <p>{`login, reason ${reason}, email ${email.success ? email.data.email || 'empty' : 'absent'}`}</p>
  );
};

const beSignedIn = (user = sessionUserFixture): void =>
  server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(user)));

/** From now on the server refuses every request, and the refresh with this code. */
const endSession = (code: EApiErrorCode): void => {
  server.use(
    http.get('*/api/backend/*', () => HttpResponse.json({}, { status: 401 })),
    http.post('*/api/auth/refresh', () => HttpResponse.json({ code }, { status: 401 })),
  );
};

const renderApp = (entries: string[] = ['/first', '/second?q=pen']) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      {
        element: <Root />,
        children: [
          { path: '/login', element: <LoginProbe /> },
          {
            element: <RequireAuth />,
            children: [
              { path: '/first', element: <p>first page</p> },
              { path: '/second', element: <Page /> },
            ],
          },
        ],
      },
    ],
    { initialEntries: entries },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient };
};

const read = async (): Promise<unknown> =>
  act(async () => apiClient('/data', z.unknown()).catch(() => undefined));

const expectLogin = async (reason: string, email: string): Promise<void> => {
  expect(await screen.findByText(`login, reason ${reason}, email ${email}`)).toBeInTheDocument();
};

describe('the end of the session of a signed-in user (6a)', () => {
  it.each([
    [InvalidRefreshToken, 'session-ended'],
    [SessionEndedByRoleChange, 'role-changed'],
  ])('opens the login page with the reason and the email: %s (H07, H09)', async (code, reason) => {
    beSignedIn();
    const { router } = renderApp();
    await screen.findByRole('button', { name: 'log out' });

    endSession(code);
    await read();

    await expectLogin(reason, EMAIL);
    const query = new URLSearchParams(router.state.location.search);
    expect(query.get('next')).toBe('/second?q=pen');
    expect(router.state.location.search).not.toContain(encodeURIComponent(EMAIL));
  });

  it('says the same on Back, where no page of that session opens (E16)', async () => {
    beSignedIn();
    const { router } = renderApp();
    await screen.findByRole('button', { name: 'log out' });
    endSession(SessionEndedByRoleChange);
    await read();
    await expectLogin('role-changed', EMAIL);

    await act(async () => router.navigate(-1));

    await waitFor(() => expect(router.state.location.search).toContain('next=%2Ffirst'));
    await expectLogin('role-changed', EMAIL);
  });

  it('keeps who it was when another request is refused afterwards (R13)', async () => {
    beSignedIn();
    const { router } = renderApp();
    await screen.findByRole('button', { name: 'log out' });
    endSession(SessionEndedByRoleChange);
    await read();
    endSession(InvalidRefreshToken);
    await read();

    await act(async () => router.navigate(-1));

    await waitFor(() => expect(router.state.location.search).toContain('next=%2Ffirst'));
    await expectLogin('role-changed', EMAIL);
  });
});

it('keeps the first end told of a page just loaded, though React has not heard of it yet', async () => {
  endSession(Unauthenticated);
  const { queryClient } = renderApp(['/login']);
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  const refuse = async (code: EApiErrorCode): Promise<void> => {
    endSession(code);
    await apiClient('/data', z.unknown()).catch(() => undefined);
  };

  // One turn of `act`: nothing is rendered between the two.
  await act(async () => {
    await refuse(SessionEndedByRoleChange);
    await refuse(InvalidRefreshToken);
  });

  expect(queryClient.getQueryData(authKeys.sessionEnd)).toEqual({
    reason: 'role-changed',
    email: '',
  });
});

describe('Back after logging out (H11)', () => {
  const logOut = async (): Promise<void> => {
    server.use(
      http.post('*/api/auth/logout', () => {
        endSession(Unauthenticated);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const button = await screen.findByRole('button', { name: 'log out' });
    await act(async () => button.click());
  };

  it('has a reason only then: logging out itself has none (E12)', async () => {
    beSignedIn();
    const { router } = renderApp();
    await logOut();
    await expectLogin('none', 'absent');
    expect(router.state.location.search).toBe('');

    await act(async () => router.navigate(-1));

    await expectLogin('session-ended', EMAIL);
    expect(router.state.location.search).toContain('next=%2Ffirst');
  });

  it('is remembered for as long as the tab is open', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      beSignedIn();
      const { router } = renderApp();
      await logOut();
      await expectLogin('none', 'absent');

      await act(async () => vi.advanceTimersByTimeAsync(60 * 60_000));
      await act(async () => router.navigate(-1));

      await expectLogin('session-ended', EMAIL);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a page loaded again', () => {
  it.each([
    [InvalidRefreshToken, 'session-ended'],
    [SessionEndedByRoleChange, 'role-changed'],
  ])(
    'says why the session the browser still held is refused: %s (H15, E20)',
    async (code, reason) => {
      endSession(code);
      renderApp();

      await expectLogin(reason, 'empty');
    },
  );

  it('says nothing to a browser without a session (E14, E21)', async () => {
    endSession(Unauthenticated);
    renderApp();

    await expectLogin('none', 'absent');
  });

  it('says nothing when the server does not answer: the session may be live', async () => {
    server.use(
      http.get('*/api/backend/auth/me', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/api/auth/refresh', () => HttpResponse.json({}, { status: 503 })),
    );
    renderApp();

    await expectLogin('none', 'absent');
  });
});

it('keeps the email in the memory of the tab alone (6a)', async () => {
  beSignedIn();
  const { queryClient } = renderApp();
  await screen.findByRole('button', { name: 'log out' });
  endSession(InvalidRefreshToken);
  await read();
  await expectLogin('session-ended', EMAIL);

  expect(queryClient.getQueryData(authKeys.sessionEnd)).toEqual({
    reason: 'session-ended',
    email: EMAIL,
  });
  expect([localStorage.length, sessionStorage.length]).toEqual([0, 0]);
});
