import { WORKING_COMPANY_HEADER } from '@finny/shared';
import { focusManager } from '@tanstack/react-query';
import { screen } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { z } from 'zod';

import { apiClient } from '@/lib';
import { mindraFixture, renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { useSessionQuery } from './hooks';
import { authKeys } from './queries';
import { useWorkingCompanyHeader } from './use-working-company';

const REFETCH_WAIT_MS = 50;

const Page = () => {
  useWorkingCompanyHeader();
  const { data: user } = useSessionQuery();
  return <p>{user?.activeCompany?.name}</p>;
};

const saveSomething = async (): Promise<string | null> => {
  let seen: string | null = null;
  server.use(
    http.post('*/api/backend/things', ({ request }) => {
      seen = request.headers.get(WORKING_COMPANY_HEADER);
      return HttpResponse.json({});
    }),
  );
  await apiClient('/things', z.object({}), { method: 'POST', body: '{}' });
  return seen;
};

describe('useWorkingCompanyHeader', () => {
  it('sends the working company of the session this tab holds with every write (QT-08 d)', async () => {
    server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(sessionUserFixture)));
    const { queryClient } = renderWithProviders(<Page />);
    await screen.findByText('Hoàn Long');
    expect(await saveSomething()).toBe('c-1');

    queryClient.setQueryData(authKeys.session, {
      ...sessionUserFixture,
      activeCompany: mindraFixture,
    });
    expect(await saveSomething()).toBe('c-2');
  });

  it('keeps the company the tab loaded with when another tab moved the session (3b)', async () => {
    let { activeCompany } = sessionUserFixture;
    server.use(
      http.get('*/api/backend/auth/me', () =>
        HttpResponse.json({ ...sessionUserFixture, activeCompany }),
      ),
    );
    const { unmount } = renderWithProviders(<Page />);
    await screen.findByText('Hoàn Long');
    activeCompany = mindraFixture;
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await delay(REFETCH_WAIT_MS);
    expect(screen.getByText('Hoàn Long')).toBeInTheDocument();
    expect(await saveSomething()).toBe('c-1');
    unmount();
    expect(await saveSomething()).toBeNull();
  });
});
