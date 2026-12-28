import { EApiErrorCode } from '@finny/shared';
import { act, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { useLocation } from 'react-router';
import { z } from 'zod';

import { apiClient } from '@/lib';
import { renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { useSessionQuery } from './hooks';
import { pageCheckOptions, quietCheckOptions, sessionOptions } from './queries';
import { useFrameDataEnabled, useResignedSession } from './use-resigned-session';

const Probe = () => {
  const { isLimitedHere } = useResignedSession();
  const isEnabled = useFrameDataEnabled();
  const { data: user } = useSessionQuery();
  const { pathname } = useLocation();
  return (
    <>
      <p>{`${user?.name ?? 'nobody'} at ${pathname}, frame data ${isEnabled ? 'on' : 'off'}`}</p>
      <p>{isLimitedHere ? 'limited here' : 'opened'}</p>
    </>
  );
};

const refusedRead = async (): Promise<unknown> =>
  apiClient('/refused', z.unknown()).catch((error: unknown) => error);

describe('useResignedSession', () => {
  beforeEach(() => {
    server.use(
      http.get('*/api/backend/refused', () =>
        HttpResponse.json({ code: EApiErrorCode.ResignedProfileOnly }, { status: 403 }),
      ),
    );
  });

  it('marks the session once for refusals that come together, and says it was at this page (E73)', async () => {
    // A director, whose way to the list of users has to go with the rest (QT-10a f).
    server.use(
      http.get('*/api/backend/auth/me', () =>
        HttpResponse.json({
          ...sessionUserFixture,
          rootPermissions: ['FIN-02.view'],
          isActiveDirector: true,
        }),
      ),
    );
    const { queryClient, router } = renderWithProviders(<Probe />, { route: '/system/users' });
    expect(
      await screen.findByText('Demo User at /system/users, frame data on'),
    ).toBeInTheDocument();
    expect(screen.getByText('opened')).toBeInTheDocument();
    const marked = vi.spyOn(queryClient, 'setQueryData');

    await Promise.all([refusedRead(), refusedRead(), refusedRead()]);

    expect(
      await screen.findByText('Demo User at /system/users, frame data off'),
    ).toBeInTheDocument();
    expect(screen.getByText('limited here')).toBeInTheDocument();
    expect(marked).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(sessionOptions.queryKey)).toEqual({
      ...sessionUserFixture,
      hasResigned: true,
      activeCompany: null,
      permissions: [],
      rootPermissions: [],
      isActiveDirector: false,
    });

    // Once the profile was opened, the same address is one opened.
    await act(async () => router.navigate('/profile'));
    expect(screen.getByText('opened')).toBeInTheDocument();
    await act(async () => router.navigate('/system/users'));
    expect(screen.getByText('opened')).toBeInTheDocument();
  });

  it('takes the page for one opened while it still waits for its session check (E39)', async () => {
    const { promise: answered, resolve: answer } = Promise.withResolvers<null>();
    server.use(
      http.get('*/api/backend/auth/session', async () => {
        await answered;
        return HttpResponse.json({ code: EApiErrorCode.ResignedProfileOnly }, { status: 403 });
      }),
    );
    const { queryClient } = renderWithProviders(<Probe />, { route: '/system/users' });
    await screen.findByText('Demo User at /system/users, frame data on');
    const check = queryClient.query(pageCheckOptions('visit-1'));

    answer(null);
    await check;

    expect(
      await screen.findByText('Demo User at /system/users, frame data off'),
    ).toBeInTheDocument();
    // The page read nothing, so the server logged nothing: `RequireAuth` reports it.
    expect(screen.getByText('opened')).toBeInTheDocument();
  });

  it('takes the page for one in use when the check does not hold it', async () => {
    server.use(
      http.get('*/api/backend/auth/session', () =>
        HttpResponse.json({ code: EApiErrorCode.ResignedProfileOnly }, { status: 403 }),
      ),
    );
    const { queryClient } = renderWithProviders(<Probe />, { route: '/system/users' });
    await screen.findByText('Demo User at /system/users, frame data on');

    await queryClient.query(quietCheckOptions('visit-1'));

    expect(await screen.findByText('limited here')).toBeInTheDocument();
  });

  it('does nothing for a guest', async () => {
    server.use(
      http.get('*/api/backend/auth/me', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/api/auth/refresh', () => HttpResponse.json({}, { status: 401 })),
    );
    const { queryClient } = renderWithProviders(<Probe />, { route: '/login' });
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    await refusedRead();

    expect(screen.getByText('nobody at /login, frame data off')).toBeInTheDocument();
    expect(queryClient.getQueryData(sessionOptions.queryKey)).toBeNull();
  });
});
