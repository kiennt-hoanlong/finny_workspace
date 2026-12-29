import { ApiError } from './api-error';
import {
  addFailedReload,
  gateView,
  getFailedReloads,
  readView,
  retryFailedReloads,
  summarizeFailedReloads,
} from './kept-read';
import { NetworkError } from './network-error';

const makeError = (status: number, requestId?: string): ApiError =>
  new ApiError(status, 'refused', null, requestId);
const timeout = Object.assign(new Error('late'), { name: 'TimeoutError' });
const ROWS = ['row'];

describe('readView', () => {
  it.each([
    ['a first read under way', { data: undefined, error: null }],
    ['a list that was read', { data: ROWS, error: null }],
  ])('%s has no failure', (_what, read) => {
    expect(readView({ ...read, fetchStatus: 'idle' })).toEqual({
      data: read.data,
      failure: null,
      reloadFailure: null,
      waiting: read.data ? null : 'reading',
    });
  });

  it('says why nothing is here yet: being read, tried again, or held back offline', () => {
    const waitingOf = (fetchStatus: 'fetching' | 'paused') =>
      readView({ data: undefined, error: null, fetchStatus }).waiting;
    expect(waitingOf('fetching')).toBe('reading');
    expect(waitingOf('paused')).toBe('offline');
    expect(readView({ data: ROWS, error: null, fetchStatus: 'paused' }).waiting).toBeNull();
  });

  it.each([makeError(500), makeError(403), makeError(404), new NetworkError(), timeout])(
    'a first read that failed takes the place of the page: %s',
    (error) => {
      expect(readView({ data: undefined, error, fetchStatus: 'idle' })).toEqual({
        data: undefined,
        failure: error,
        reloadFailure: null,
        waiting: null,
      });
    },
  );

  it.each([makeError(500), makeError(504), new NetworkError(), timeout])(
    'a reload that failed keeps what was read: %s',
    (error) => {
      const view = readView({ data: ROWS, error, fetchStatus: 'idle' });
      expect(view.data).toBe(ROWS);
      expect(view.failure).toBeNull();
      expect(view.reloadFailure).not.toBeNull();
    },
  );

  it.each([403, 404])('a reload refused with %d takes the page away', (status) => {
    const error = makeError(status);
    expect(readView({ data: ROWS, error, fetchStatus: 'idle' })).toEqual({
      data: undefined,
      failure: error,
      reloadFailure: null,
      waiting: null,
    });
  });

  it.each([403, 404])('a reload refused with %d keeps what was read where asked to', (status) => {
    const view = readView(
      { data: ROWS, error: makeError(status), fetchStatus: 'idle' },
      { isKeptWhenRefused: true },
    );
    expect(view.data).toBe(ROWS);
    expect(view.failure).toBeNull();
    expect(view.reloadFailure).not.toBeNull();
  });

  it('leaves out a failed reload the screen tells itself, and only that one', () => {
    const removed = makeError(409);
    const reload = (error: Error) =>
      readView(
        { data: ROWS, error, fetchStatus: 'idle' },
        { isToldByScreen: (failed) => failed === removed },
      );
    expect(reload(removed)).toEqual({
      data: ROWS,
      failure: null,
      reloadFailure: null,
      waiting: null,
    });
    expect(reload(makeError(409)).reloadFailure).not.toBeNull();
  });

  it('says nothing of an ended session: the login page is on its way', () => {
    expect(readView({ data: ROWS, error: makeError(401), fetchStatus: 'idle' })).toEqual({
      data: ROWS,
      failure: null,
      reloadFailure: null,
      waiting: null,
    });
  });

  it('tells a lost connection, before the request or during it, from any other failure', () => {
    const isLost = (error: Error | null, fetchStatus: 'idle' | 'paused') =>
      readView({ data: ROWS, error, fetchStatus }).reloadFailure?.isConnectionLost;
    expect(isLost(new NetworkError(), 'idle')).toBe(true);
    expect(isLost(null, 'paused')).toBe(true);
    expect(isLost(makeError(500), 'idle')).toBe(false);
    expect(isLost(timeout, 'idle')).toBe(false);
  });
});

describe('gateView', () => {
  const makeRead = (view: Partial<Parameters<typeof gateView>[0][number]> = {}) => ({
    data: undefined,
    failure: null,
    waiting: null,
    isReading: false,
    retry: vi.fn(),
    ...view,
  });
  const failed = (error: Error) =>
    makeRead({ failure: { error, requestId: undefined, onRetry: vi.fn() } });

  it('is ready once each read has something, even an empty list', () => {
    expect(gateView([makeRead({ data: [] }), makeRead({ data: null })])).toEqual({
      state: 'ready',
    });
  });

  it('waits while one is still read', () => {
    const view = gateView([makeRead({ data: ROWS }), makeRead({ waiting: 'reading' })]);
    expect(view).toEqual({ state: 'reading' });
  });

  it('is offline when one is held back, and asks for that one only', () => {
    const [here, held] = [makeRead({ data: ROWS }), makeRead({ waiting: 'offline' })];
    const view = gateView([here, held]);
    expect(view.state).toBe('offline');
    if (view.state === 'offline') view.onRetry();
    expect(held.retry).toHaveBeenCalledTimes(1);
    expect(here.retry).not.toHaveBeenCalled();
  });

  it('US-09 E36 tells the first failure, and asks again for each that failed, no other', () => {
    const error = makeError(500);
    const [first, second] = [failed(error), failed(new NetworkError())];
    const others = [makeRead({ data: ROWS }), makeRead({ waiting: 'reading' })];
    const view = gateView([...others, first, second]);
    expect(view).toMatchObject({ state: 'failed', error });
    if (view.state === 'failed') view.onRetry();
    expect(first.retry).toHaveBeenCalledTimes(1);
    expect(second.retry).toHaveBeenCalledTimes(1);
    others.forEach(({ retry }) => expect(retry).not.toHaveBeenCalled());
  });

  it('says nothing of an ended session: the login page is on its way (US-03 R133)', () => {
    expect(gateView([failed(makeError(401))])).toEqual({ state: 'reading' });
  });
});

describe('the failed reloads of the page', () => {
  const removals: (() => void)[] = [];
  const add = (isConnectionLost: boolean, requestId?: string, retry = vi.fn()) => {
    removals.push(addFailedReload({ isConnectionLost, requestId, retry }));
    return retry;
  };

  afterEach(() => {
    removals.splice(0).forEach((remove) => remove());
  });

  it('are none once each is gone', () => {
    expect(summarizeFailedReloads(getFailedReloads())).toBeNull();
    const remove = addFailedReload({ isConnectionLost: false, retry: vi.fn() });
    expect(getFailedReloads()).toHaveLength(1);
    remove();
    expect(summarizeFailedReloads(getFailedReloads())).toBeNull();
  });

  it('are a lost connection only when every one is (US-02 E28)', () => {
    add(true);
    expect(summarizeFailedReloads(getFailedReloads())?.isConnectionLost).toBe(true);
    add(false, 'req-1');
    expect(summarizeFailedReloads(getFailedReloads())).toEqual({
      isConnectionLost: false,
      requestId: 'req-1',
    });
  });

  it('are all asked for again together (US-02 E27)', () => {
    const first = add(false);
    const second = add(false);
    retryFailedReloads();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });
});
