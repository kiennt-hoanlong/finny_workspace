import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { server } from '@/test-utils';

import { useUploadFileMutation } from './hooks';

import type { ReactNode } from 'react';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe('useUploadFileMutation', () => {
  it('uploads once, never again on a failure', async () => {
    let requests = 0;
    server.use(
      http.post('*/api/backend/files', () => {
        requests += 1;
        return new HttpResponse(null, { status: 500 });
      }),
    );
    const { result } = renderHook(() => useUploadFileMutation(), { wrapper });

    act(() => result.current.mutate(new File(['pdf'], 'bctc.pdf')));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(requests).toBe(1);
  });
});
