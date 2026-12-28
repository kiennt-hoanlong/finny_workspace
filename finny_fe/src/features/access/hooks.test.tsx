import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { refreshAfterWrite } from '@/lib';
import { renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { useIsApprovalParticipant, useSidebarModules } from './hooks';
import { accessKeys, screenCheckOptions } from './queries';

import type { TAuthUser } from '@/features/auth';

const VIEW_USERS = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);

const Frame = () => {
  const modules = useSidebarModules();
  const isParticipant = useIsApprovalParticipant();
  return (
    <>
      <p>{`participant: ${String(isParticipant)}`}</p>
      <ul>
        {modules.map(({ id }) => (
          <li key={id}>{id}</li>
        ))}
      </ul>
    </>
  );
};

/** Serves the session and counts how often the frame asks about requests to the CEO. */
const signInAs = (user: Partial<TAuthUser>): { reads: number } => {
  const counter = { reads: 0 };
  server.use(
    http.get('*/api/backend/auth/me', () => HttpResponse.json({ ...sessionUserFixture, ...user })),
    http.get('*/api/backend/approvals/access', () => {
      counter.reads += 1;
      return HttpResponse.json({ isVisible: true });
    }),
  );
  return counter;
};

describe('the data of the frame', () => {
  it('is read for someone who still works', async () => {
    const counter = signInAs({ permissions: [VIEW_USERS] });
    renderWithProviders(<Frame />);

    expect(await screen.findByText('participant: true')).toBeInTheDocument();
    expect(screen.getByText('system')).toBeInTheDocument();
    expect(counter.reads).toBe(1);
  });

  it.each([
    ['who resigned (E71, E72)', true],
    ['without a role at any company (H61)', false],
  ])('is neither read nor taken from the cache for someone %s', async (_who, hasResigned) => {
    const counter = signInAs({ permissions: [], activeCompany: null, hasResigned });
    const { queryClient } = renderWithProviders(<Frame />);
    act(() => {
      queryClient.setQueryData(accessKeys.approvals(), { isVisible: true });
    });
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    expect(screen.getByText('participant: false')).toBeInTheDocument();
    expect(screen.queryAllByRole('listitem')).toEqual([]);
    await act(async () => queryClient.invalidateQueries());
    expect(counter.reads).toBe(0);
  });
});

it('FIN-02 US-08 E35 a write does not ask again whether a screen may open: each refusal is logged', async () => {
  const queryClient = new QueryClient();
  const queryFn = vi.fn();
  const { queryKey, meta } = screenCheckOptions({
    path: '/catalogs/accounts',
    module: EAuditModule.Fin02,
    action: EPermissionAction.View,
  });
  new QueryObserver(queryClient, {
    queryKey,
    queryFn,
    meta,
    initialData: null,
    staleTime: Infinity,
  }).subscribe(vi.fn());

  await refreshAfterWrite(queryClient);

  expect(queryFn).not.toHaveBeenCalled();
});
