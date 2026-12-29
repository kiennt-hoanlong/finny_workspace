import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { employeeKeys } from '@/features/employee';
import { myProfileFixture, server } from '@/test-utils';

import { useUpdateMyProfileMutation } from './hooks';

import type { ReactNode } from 'react';

it('makes the record pages stale once the phone number they show is saved (US-09 H89)', async () => {
  server.use(http.patch('*/api/backend/me/profile', () => HttpResponse.json(myProfileFixture)));
  const queryClient = new QueryClient();
  queryClient.setQueryData(employeeKeys.detail('emp-1'), {});
  const { result } = renderHook(() => useUpdateMyProfileMutation(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });

  result.current.mutate({ phone: '0912 345 678', defaultCompanyId: null });

  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(queryClient.getQueryState(employeeKeys.detail('emp-1'))?.isInvalidated).toBe(true);
});
