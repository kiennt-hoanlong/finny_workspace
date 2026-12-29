import { renderHook } from '@testing-library/react';

import { useUploadOnce } from './use-upload-once';

const HOUR_MS = 60 * 60 * 1000;

describe('useUploadOnce (FIN-01 mục 6 dòng 7)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('stores a file once, and again once the backend may have dropped it (FIN-21)', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-12T03:00:00.000Z') });
    let count = 0;
    const upload = vi.fn(() => {
      count += 1;
      return Promise.resolve({ storedFileId: `file-${count}` });
    });
    const { result } = renderHook(() => useUploadOnce(upload as never));
    const file = new File(['a'], 'a.pdf');

    expect(await result.current(file)).toBe('file-1');
    vi.advanceTimersByTime(HOUR_MS);
    expect(await result.current(file)).toBe('file-1');
    expect(upload).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(12 * HOUR_MS);
    expect(await result.current(file)).toBe('file-2');
    expect(await result.current(new File(['a'], 'a.pdf'))).toBe('file-3');
  });
});
