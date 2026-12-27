import { EApiErrorCode } from '@finny/shared';
import { delay, http, HttpResponse } from 'msw';
import { z } from 'zod';

import { server } from '@/test-utils/msw';

import { apiClient, onSessionEnd } from './api-client';
import { ApiError } from './api-error';
import { NetworkError } from './network-error';
import { getSessionEnd } from './session-refresh';

const okSchema = z.object({ ok: z.boolean() });
const { InvalidRefreshToken, SessionEndedByRoleChange, Unauthenticated } = EApiErrorCode;

const refuseRead = (code: EApiErrorCode = Unauthenticated): void =>
  server.use(http.get('*/data', () => HttpResponse.json({ code }, { status: 401 })));
const answerRefresh = (answer: () => Response | Promise<Response>): void =>
  server.use(http.post('*/api/auth/refresh', answer));
const refuseRefresh = (code: EApiErrorCode): void =>
  answerRefresh(() => HttpResponse.json({ code }, { status: 401 }));

const read = async (): Promise<unknown> =>
  apiClient('/data', okSchema).catch((error: unknown) => error);

describe('a 401 and the refresh that follows', () => {
  const ended = vi.fn();
  let stopListening: () => void;

  beforeEach(() => {
    ended.mockReset();
    stopListening = onSessionEnd(() => {
      ended(getSessionEnd());
    });
  });

  afterEach(() => {
    stopListening();
    vi.unstubAllGlobals();
  });

  it.each([
    [
      'the session ended, no reason given',
      Unauthenticated,
      InvalidRefreshToken,
      { hadSession: true, isRoleChange: false },
    ],
    [
      'the roles changed, told by the request itself',
      SessionEndedByRoleChange,
      SessionEndedByRoleChange,
      { hadSession: true, isRoleChange: true },
    ],
    [
      'the roles changed, told by the refresh alone: the access token had run out (H08)',
      Unauthenticated,
      SessionEndedByRoleChange,
      { hadSession: true, isRoleChange: true },
    ],
    [
      'the browser holds no session',
      Unauthenticated,
      Unauthenticated,
      { hadSession: false, isRoleChange: false },
    ],
  ])(
    'announces the end once and says what is known of it: %s',
    async (_case, first, second, end) => {
      refuseRead(first);
      refuseRefresh(second);

      await expect(read()).resolves.toMatchObject({ status: 401 });

      expect(ended.mock.calls).toEqual([[end]]);
    },
  );

  it('believes a request that is refused again after a refresh', async () => {
    refuseRead(SessionEndedByRoleChange);
    answerRefresh(() => new HttpResponse(null, { status: 204 }));

    await expect(read()).resolves.toMatchObject({ status: 401 });

    expect(ended.mock.calls).toEqual([[{ hadSession: true, isRoleChange: true }]]);
  });

  // The session may well be live: the page shows the failure, and nobody is sent away.
  it.each([
    ['fails', () => HttpResponse.json({}, { status: 503 }), { status: 503 }],
    ['asks to wait', () => HttpResponse.json({}, { status: 429 }), { status: 429 }],
    ['is not found', () => HttpResponse.json({}, { status: 404 }), { status: 404 }],
  ])(
    'announces nothing when the refresh %s, and rejects with that failure (R05)',
    async (_what, answer, failure) => {
      refuseRead();
      answerRefresh(answer);

      const error = await read();

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject(failure);
      expect(ended).not.toHaveBeenCalled();
    },
  );

  it('announces nothing when the connection is lost during the refresh (R01)', async () => {
    refuseRead();
    answerRefresh(() => HttpResponse.error());

    await expect(read()).resolves.toBeInstanceOf(NetworkError);

    expect(ended).not.toHaveBeenCalled();
  });

  it('refreshes again at the next request after one that failed', async () => {
    let refreshes = 0;
    server.use(
      http.get('*/data', () =>
        refreshes < 2 ? HttpResponse.json({}, { status: 401 }) : HttpResponse.json({ ok: true }),
      ),
    );
    answerRefresh(() => {
      refreshes += 1;
      return new HttpResponse(null, { status: refreshes === 1 ? 503 : 204 });
    });

    await expect(read()).resolves.toMatchObject({ status: 503 });
    await expect(read()).resolves.toEqual({ ok: true });
  });

  it('takes turns with the other tabs, which hold the same single-use token (E33)', async () => {
    const waiting: (() => void)[] = [];
    const names: string[] = [];
    // One lock for every tab: a turn starts when the one before it is over.
    let isTaken = false;
    const takeTurn = async (): Promise<void> => {
      if (isTaken) {
        await new Promise<void>((resolve) => {
          waiting.push(resolve);
        });
      }
      isTaken = true;
    };
    const locks = {
      request: async (name: string, work: () => Promise<unknown>): Promise<unknown> => {
        names.push(name);
        await takeTurn();
        try {
          return await work();
        } finally {
          isTaken = false;
          waiting.shift()?.();
        }
      },
    };
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { locks }));
    let running = 0;
    let most = 0;
    answerRefresh(async () => {
      running += 1;
      most = Math.max(most, running);
      await delay(5);
      running -= 1;
      return new HttpResponse(null, { status: 204 });
    });
    const { refreshSession: refreshHere } = await import('./session-refresh');
    vi.resetModules();
    // A second copy of the module stands for the other tab.
    const { refreshSession: refreshThere } = await import('./session-refresh');
    const request = async (): Promise<Response> =>
      fetch('http://localhost:3000/api/auth/refresh', { method: 'POST' });

    await Promise.all([refreshHere(request), refreshThere(request)]);

    expect(names).toEqual(['auth-refresh', 'auth-refresh']);
    expect(most).toBe(1);
  });
});
