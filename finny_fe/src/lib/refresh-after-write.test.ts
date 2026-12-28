import { QueryClient, QueryObserver } from '@tanstack/react-query';

import { KEPT_AFTER_WRITE, refreshAfterWrite } from './refresh-after-write';

import type { QueryKey } from '@tanstack/react-query';

const OWN = ['voucher-types'];
const PICKER = ['lookups'];

const setup = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  });
  const isStale = (queryKey: QueryKey) => queryClient.getQueryState(queryKey)?.isInvalidated;
  /** Puts a query on screen, already read once; `read` answers the reads after that. */
  const show = (
    queryKey: QueryKey,
    read: () => Promise<string>,
    meta?: typeof KEPT_AFTER_WRITE,
  ) => {
    const queryFn = vi.fn(read);
    queryClient.setQueryData(queryKey, 'before');
    new QueryObserver(queryClient, { queryKey, queryFn, meta }).subscribe(() => undefined);
    return queryFn;
  };
  return { queryClient, isStale, show };
};

const never = async () => Promise.withResolvers<string>().promise;
const after = async () => Promise.resolve('after');

describe('refreshAfterWrite (FIN-02 US-08)', () => {
  it('E39, E40 reads what is on screen once, and marks the rest stale without reading it', async () => {
    const { queryClient, isStale, show } = setup();
    const own = show(OWN, after);
    const shown = show(['numbering'], after);
    queryClient.setQueryData(PICKER, 'before');

    await refreshAfterWrite(queryClient, [OWN]);

    expect(own).toHaveBeenCalledTimes(1);
    expect(shown).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(OWN)).toBe('after');
    expect(isStale(PICKER)).toBe(true);
    expect(queryClient.getQueryData(PICKER)).toBe('before');
  });

  it('H44 waits for its own keys only', async () => {
    const { queryClient, show } = setup();
    show(OWN, after);
    const slow = show(PICKER, never);

    await refreshAfterWrite(queryClient, [OWN]);

    expect(slow).toHaveBeenCalledTimes(1);
  });

  it('E42 marks everything stale without a key of its own', async () => {
    const { queryClient, isStale } = setup();
    queryClient.setQueryData(PICKER, 'before');

    await refreshAfterWrite(queryClient);

    expect(isStale(PICKER)).toBe(true);
  });

  it('leaves alone a query whose meta refuses it', async () => {
    const { queryClient, isStale, show } = setup();
    const copy = show(['copy'], after, KEPT_AFTER_WRITE);

    await refreshAfterWrite(queryClient, [OWN]);

    expect(copy).not.toHaveBeenCalled();
    expect(isStale(['copy'])).toBe(false);
  });

  it('US-07 E26 marks what was deleted, with what is under it, and does not read it', async () => {
    const { queryClient, isStale, show } = setup();
    const gone = [...OWN, 'detail', 'x'];
    const detail = show(gone, after);
    const rows = show([...gone, 'rows'], after);
    const list = show([...OWN, 'list'], after);

    await refreshAfterWrite(queryClient, [OWN], gone);

    expect(list).toHaveBeenCalledTimes(1);
    expect(detail).not.toHaveBeenCalled();
    expect(rows).not.toHaveBeenCalled();
    expect(isStale(gone)).toBe(true);
  });

  it('E41, E43 a read that began before the write does not stand for one made after it', async () => {
    const { queryClient, show } = setup();
    const first = Promise.withResolvers<string>();
    const shown = show(PICKER, async () =>
      shown.mock.calls.length === 1 ? first.promise : 'after both writes',
    );

    await refreshAfterWrite(queryClient);
    await refreshAfterWrite(queryClient);
    first.resolve('after the first write');

    await vi.waitFor(() => expect(queryClient.getQueryData(PICKER)).toBe('after both writes'));
    expect(shown).toHaveBeenCalledTimes(2);
  });

  /** Asks for a query never read before; the first answer is held until `first` is resolved. */
  const askFirst = (queryClient: QueryClient, queryKey: QueryKey, retry = 0) => {
    const first = Promise.withResolvers<string>();
    const queryFn = vi
      .fn<() => Promise<string>>()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValue('after');
    const observer = new QueryObserver(queryClient, { queryKey, queryFn, retry, retryDelay: 1 });
    const statuses: string[] = [];
    const close = observer.subscribe(({ status }) => statuses.push(status));
    return { first, queryFn, statuses, close };
  };

  it('a first read asked before the write is read again once it answers, without an error', async () => {
    const { queryClient } = setup();
    const { first, queryFn, statuses } = askFirst(queryClient, OWN);

    const refreshed = refreshAfterWrite(queryClient, [OWN]);
    first.resolve('before');
    await refreshed;

    expect(queryClient.getQueryData(OWN)).toBe('after');
    expect(queryFn).toHaveBeenCalledTimes(2);
    expect(statuses).not.toContain('error');
  });

  it('waits for the second read of a first read on screen under its own keys', async () => {
    const { queryClient } = setup();
    const answers = [Promise.withResolvers<string>(), Promise.withResolvers<string>()];
    const queryFn = vi.fn(async () => answers[queryFn.mock.calls.length - 1]?.promise ?? '');
    new QueryObserver(queryClient, { queryKey: OWN, queryFn }).subscribe(() => undefined);
    const onDone = vi.fn();

    const refresh = refreshAfterWrite(queryClient, [OWN]).then(onDone);
    answers[0]?.resolve('before');
    await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2));
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
    expect(onDone).not.toHaveBeenCalled();

    answers[1]?.resolve('after');
    await refresh;
    expect(queryClient.getQueryData(OWN)).toBe('after');
  });

  it('a read whose screen closed before the write stays stale once it answers', async () => {
    const { queryClient, isStale } = setup();
    const { first, queryFn, close } = askFirst(queryClient, PICKER);
    close();

    await refreshAfterWrite(queryClient, [OWN]);
    first.resolve('before');

    await vi.waitFor(() => expect(queryClient.getQueryData(PICKER)).toBe('before'));
    await vi.waitFor(() => expect(isStale(PICKER)).toBe(true));
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it('a read called by a function still answers it: no failure is told', async () => {
    const { queryClient, isStale } = setup();
    const first = Promise.withResolvers<string>();
    const rate = queryClient.query({ queryKey: ['rate'], queryFn: async () => first.promise });

    await refreshAfterWrite(queryClient, [OWN]);
    first.resolve('24000');

    await expect(rate).resolves.toBe('24000');
    await vi.waitFor(() => expect(isStale(['rate'])).toBe(true));
  });

  it('does not wait for a read of its own keys whose screen closed', async () => {
    const { queryClient } = setup();
    const { close } = askFirst(queryClient, [...OWN, 'preview']);
    close();
    let isDone = false;

    void refreshAfterWrite(queryClient, [OWN]).then(() => {
      isDone = true;
    });

    await vi.waitFor(() => expect(isDone).toBe(true));
  });

  it('does not take up again the retries of a read whose screen closed', async () => {
    const { queryClient } = setup();
    const { first, queryFn, close } = askFirst(queryClient, PICKER, 2);
    close();

    await refreshAfterWrite(queryClient);
    first.reject(new Error('500'));

    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it('does not ask again for a first read that fails: its screen says so', async () => {
    const { queryClient } = setup();
    const { first, queryFn } = askFirst(queryClient, OWN);

    const refreshed = refreshAfterWrite(queryClient, [OWN]);
    first.reject(new Error('500'));
    await refreshed;

    expect(queryFn).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryState(OWN)?.status).toBe('error');
  });

  it('leaves alone a query under its own keys whose meta refuses it', async () => {
    const { queryClient, isStale, show } = setup();
    const revision = [...OWN, 'revision'];
    const read = show(revision, after, KEPT_AFTER_WRITE);

    await refreshAfterWrite(queryClient, [OWN]);

    expect(read).not.toHaveBeenCalled();
    expect(isStale(revision)).toBe(false);
  });

  it('R49, R50 a read that fails is not a failure of the write', async () => {
    const { queryClient, show } = setup();
    const fail = async () => Promise.reject(new Error('500'));
    show(OWN, fail);
    show(PICKER, fail);

    await expect(refreshAfterWrite(queryClient, [OWN])).resolves.toBeUndefined();
  });
});
