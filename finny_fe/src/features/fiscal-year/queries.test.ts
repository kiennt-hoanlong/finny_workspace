import { periodLockPreviewOptions } from './queries';

describe('periodLockPreviewOptions', () => {
  it('M1 reads the preview once per opening: it runs a balance reconciliation', () => {
    const options = periodLockPreviewOptions('p-2025-08');

    expect({
      retry: options.retry,
      refetchOnWindowFocus: options.refetchOnWindowFocus,
      refetchOnReconnect: options.refetchOnReconnect,
      staleTime: options.staleTime,
    }).toEqual({
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      staleTime: 0,
    });
  });
});
