import { onlineManager, QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { ApiError } from './api-error';
import { getFailedReloads, retryFailedReloads } from './kept-read';
import { makeQueryClient } from './query-client';
import { useKeptRead } from './use-kept-read';

import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const KEY = ['rows'];

const makeClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const renderRead = (read: () => Promise<string>, client = makeClient()) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(
    () => {
      const query: UseQueryResult<string> = useQuery({ queryKey: KEY, queryFn: read });
      return useKeptRead(query);
    },
    { wrapper },
  );
  const reload = async (): Promise<void> =>
    act(async () => client.refetchQueries({ queryKey: KEY }));
  return { ...hook, reload };
};

describe('useKeptRead', () => {
  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('gives a failed first read, and how to ask again', async () => {
    const read = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new ApiError(500, 'down', null, 'req-1'))
      .mockResolvedValue('first');
    const { result } = renderRead(read);
    await waitFor(() => expect(result.current.failure).not.toBeNull());
    expect(result.current.failure?.requestId).toBe('req-1');
    expect(getFailedReloads()).toHaveLength(0);

    act(() => result.current.failure?.onRetry());

    await waitFor(() => expect(result.current.data).toBe('first'));
    expect(result.current.failure).toBeNull();
  });

  it('US-03 E128 only waits while a first read that failed is tried again', async () => {
    const read = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new ApiError(500, 'down'))
      .mockResolvedValue('first');
    const client = makeQueryClient();
    const { queries, ...others } = client.getDefaultOptions();
    client.setDefaultOptions({ ...others, queries: { ...queries, retryDelay: 20 } });
    const { result } = renderRead(read, client);

    await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    expect(result.current).toMatchObject({ failure: null, waiting: 'reading' });
    await waitFor(() => expect(result.current.data).toBe('first'));
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('US-03 E129 waits offline for a first read held back, and reads by itself once back', async () => {
    onlineManager.setOnline(false);
    const read = vi.fn<() => Promise<string>>().mockResolvedValue('first');
    const { result } = renderRead(read);
    await waitFor(() => expect(result.current.waiting).toBe('offline'));

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.waiting).toBe('offline'));
    expect(read).not.toHaveBeenCalled();

    act(() => onlineManager.setOnline(true));
    await waitFor(() => expect(result.current.data).toBe('first'));
    expect(result.current.waiting).toBeNull();
  });

  it('keeps what was read when a reload fails, and tells the page until one goes through', async () => {
    const read = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce('first')
      .mockRejectedValueOnce(new ApiError(500, 'down', null, 'req-2'))
      .mockResolvedValue('second');
    const { result, reload } = renderRead(read);
    await waitFor(() => expect(result.current.data).toBe('first'));

    await reload();
    await waitFor(() => expect(getFailedReloads()).toHaveLength(1));
    expect(result.current).toMatchObject({ data: 'first', failure: null, waiting: null });

    act(retryFailedReloads);
    await waitFor(() => expect(result.current.data).toBe('second'));
    expect(getFailedReloads()).toHaveLength(0);
  });

  it('US-01 E30, E31 tells the page only after the tries of the app are used up', async () => {
    const late = Object.assign(new Error('late'), { name: 'TimeoutError' });
    const answers = ['first', new ApiError(500, 'down'), 'second', late, late, late];
    /** How many failures the page was told of as each try began. */
    const toldAt: number[] = [];
    const read = async (): Promise<string> => {
      const answer = answers[toldAt.length];
      toldAt.push(getFailedReloads().length);
      if (typeof answer === 'string') return answer;
      throw answer ?? new Error('one try too many');
    };
    const client = makeQueryClient();
    const { queries, ...others } = client.getDefaultOptions();
    client.setDefaultOptions({ ...others, queries: { ...queries, retryDelay: 1 } });
    const { result, reload } = renderRead(read, client);
    await waitFor(() => expect(result.current.data).toBe('first'));

    await reload();
    await waitFor(() => expect(result.current.data).toBe('second'));
    expect(getFailedReloads()).toHaveLength(0);

    await reload();
    await waitFor(() => expect(getFailedReloads()).toHaveLength(1));
    expect(getFailedReloads()[0]?.isConnectionLost).toBe(false);
    expect(result.current).toMatchObject({ data: 'second', failure: null, waiting: null });
    expect(toldAt).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('tells the page no more once the screen is gone', async () => {
    const read = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce('first')
      .mockRejectedValue(new Error('down'));
    const { result, reload, unmount } = renderRead(read);
    await waitFor(() => expect(result.current.data).toBe('first'));
    await reload();
    await waitFor(() => expect(getFailedReloads()).toHaveLength(1));

    unmount();

    expect(getFailedReloads()).toHaveLength(0);
  });

  it('counts a reload held back offline as a lost connection, until the network is back', async () => {
    const read = vi.fn<() => Promise<string>>().mockResolvedValue('first');
    const { result, reload } = renderRead(read);
    await waitFor(() => expect(result.current.data).toBe('first'));

    act(() => onlineManager.setOnline(false));
    void reload();
    await waitFor(() => expect(getFailedReloads()).toHaveLength(1));
    expect(getFailedReloads()[0]?.isConnectionLost).toBe(true);
    expect(result.current).toMatchObject({ data: 'first', failure: null, waiting: null });

    act(() => onlineManager.setOnline(true));
    await waitFor(() => expect(getFailedReloads()).toHaveLength(0));
  });
});
