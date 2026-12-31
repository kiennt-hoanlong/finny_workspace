// @vitest-environment node
import { EApiErrorCode } from '@finny/shared';
import { delay, http, HttpResponse } from 'msw';

import { server } from '@/test-utils/msw';

import { createApp } from './app';

vi.mock('./logger', () => ({ logger: { error: vi.fn() } }));

const app = createApp();
const API = process.env.API_URL;
const SESSION = 'access_token=a-old; refresh_token=r-1';

const post = (path: string, cookie: string, body: object = {}): Response | Promise<Response> =>
  app.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body),
  });

const getCookiePairs = (response: Response): string[] =>
  response.headers.getSetCookie().map((cookie) => cookie.split(';')[0] ?? '');

const CLEARED = ['access_token=', 'refresh_token='];
const CLEARED_BY_ROLE_CHANGE = ['access_token='];
const PASSWORDS = { currentPassword: 'old-password1', newPassword: 'new-password1' };

/** What a backend that cannot tell whether the session stands answers, and what the browser gets. */
const NO_ANSWERS: [string, () => Response | Promise<Response>, number, EApiErrorCode][] = [
  [
    'the backend fails',
    () => HttpResponse.json({ code: EApiErrorCode.UpstreamUnavailable }, { status: 503 }),
    503,
    EApiErrorCode.UpstreamUnavailable,
  ],
  [
    'the backend asks to wait',
    () => HttpResponse.json({ code: EApiErrorCode.RateLimited }, { status: 429 }),
    429,
    EApiErrorCode.RateLimited,
  ],
  [
    'the backend is unreachable',
    () => HttpResponse.error(),
    502,
    EApiErrorCode.UpstreamUnavailable,
  ],
  [
    'the backend does not answer in time',
    async () => {
      await delay('infinite');
      return HttpResponse.json({});
    },
    504,
    EApiErrorCode.UpstreamUnavailable,
  ],
];

describe('a refresh the backend refuses (R06)', () => {
  const refuseWith = (code: EApiErrorCode): void =>
    server.use(
      http.post(`${API}/auth/refresh`, () => HttpResponse.json({ code }, { status: 401 })),
    );

  it('drops the cookies and passes the code on', async () => {
    const code = EApiErrorCode.InvalidRefreshToken;
    refuseWith(code);

    const response = await post('/api/auth/refresh', SESSION);

    expect(response.status).toBe(401);
    expect(getCookiePairs(response)).toEqual(CLEARED);
    expect(response.headers.getSetCookie().join(';')).toContain('Max-Age=0');
    await expect(response.json()).resolves.toMatchObject({ code });
  });

  it('keeps the refresh token after a change of roles, for the other tabs to be told so (E62)', async () => {
    const code = EApiErrorCode.SessionEndedByRoleChange;
    refuseWith(code);

    const first = await post('/api/auth/refresh', SESSION);
    const second = await post('/api/auth/refresh', 'refresh_token=r-1');

    expect(getCookiePairs(first)).toEqual(CLEARED_BY_ROLE_CHANGE);
    expect([first.status, second.status]).toEqual([401, 401]);
    await expect(first.json()).resolves.toMatchObject({ code });
    await expect(second.json()).resolves.toMatchObject({ code });
  });

  it('still drops that refresh token at logout (E63)', async () => {
    refuseWith(EApiErrorCode.SessionEndedByRoleChange);

    const response = await post('/api/auth/logout', 'refresh_token=r-1');

    expect(response.status).toBe(204);
    expect(getCookiePairs(response)).toEqual(CLEARED);
  });

  it('answers a browser without a session the common 401, asking the backend nothing', async () => {
    const response = await post('/api/auth/refresh', '');

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({ code: EApiErrorCode.Unauthenticated });
  });

  // Its answer may arrive after someone logged in: it must not drop cookies the request never had.
  it.each([
    ['/api/auth/refresh', {}],
    ['/api/auth/change-password', PASSWORDS],
  ])('drops no cookie for a request that carried none: %s (E14)', async (path, body) => {
    const response = await post(path, '', body);

    expect(response.status).toBe(401);
    expect(response.headers.getSetCookie()).toEqual([]);
  });
});

describe('a refresh nobody can answer (R05)', () => {
  it.each(NO_ANSWERS)('keeps the session when %s', async (_what, answer, status, code) => {
    server.use(http.post(`${API}/auth/refresh`, answer));

    const response = await post('/api/auth/refresh', SESSION);

    expect(response.status).toBe(status);
    expect(response.headers.getSetCookie()).toEqual([]);
    await expect(response.json()).resolves.toMatchObject({ code });
  });

  it('refreshes at the next try, with the same token', async () => {
    let tries = 0;
    server.use(
      http.post(`${API}/auth/refresh`, () => {
        tries += 1;
        return tries === 1
          ? HttpResponse.json({}, { status: 503 })
          : HttpResponse.json({
              success: true,
              data: { accessToken: 'a-2', refreshToken: 'r-2' },
            });
      }),
    );
    await post('/api/auth/refresh', SESSION);

    const response = await post('/api/auth/refresh', SESSION);

    expect(response.status).toBe(204);
    expect(getCookiePairs(response)).toEqual(['access_token=a-2', 'refresh_token=r-2']);
  });

  it('leaves the session of someone changing the password as it was', async () => {
    server.use(
      http.post(`${API}/auth/change-password`, () => HttpResponse.json({}, { status: 401 })),
      http.post(`${API}/auth/refresh`, () => HttpResponse.json({}, { status: 503 })),
    );

    const response = await post('/api/auth/change-password', SESSION, PASSWORDS);

    expect(response.status).toBe(503);
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('still logs out here', async () => {
    server.use(
      http.post(`${API}/auth/logout`, () => HttpResponse.json({}, { status: 401 })),
      http.post(`${API}/auth/refresh`, () => HttpResponse.json({}, { status: 503 })),
    );

    const response = await post('/api/auth/logout', SESSION);

    expect(response.status).toBe(204);
    expect(getCookiePairs(response)).toEqual(CLEARED);
  });
});

describe('a change of password after the session ended', () => {
  it('says why, and keeps the refresh token for the other tabs', async () => {
    const code = EApiErrorCode.SessionEndedByRoleChange;
    server.use(
      http.post(`${API}/auth/change-password`, () => HttpResponse.json({ code }, { status: 401 })),
      http.post(`${API}/auth/refresh`, () => HttpResponse.json({ code }, { status: 401 })),
    );

    const response = await post('/api/auth/change-password', SESSION, PASSWORDS);

    expect(response.status).toBe(401);
    expect(getCookiePairs(response)).toEqual(CLEARED_BY_ROLE_CHANGE);
    await expect(response.json()).resolves.toMatchObject({ code });
  });
});

describe('GET /auth/session through the pass-through', () => {
  it('goes to the backend with the token, and comes back as it is', async () => {
    let authorization: string | null = null;
    server.use(
      http.get(`${API}/auth/session`, ({ request }) => {
        authorization = request.headers.get('authorization');
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const response = await app.request('/api/backend/auth/session', {
      headers: { cookie: 'access_token=a-1' },
    });

    expect([response.status, authorization]).toEqual([204, 'Bearer a-1']);
  });

  it('is open to that method alone (R11)', async () => {
    const reached = vi.fn();
    server.use(
      http.all(`${API}/auth/session`, () => {
        reached();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const response = await post('/api/backend/auth/session', SESSION);

    expect(response.status).toBe(404);
    expect(reached).not.toHaveBeenCalled();
  });
});

describe('GET /auth/access through the pass-through (FIN-01 QT-33 d, TASK-1516)', () => {
  it('goes to the backend with the token, and to that method alone', async () => {
    const reached = vi.fn();
    server.use(
      http.all(`${API}/auth/access`, ({ request }) => {
        reached(request.method, request.headers.get('authorization'));
        return HttpResponse.json({ success: true, data: { permissions: [] } });
      }),
    );

    const response = await app.request('/api/backend/auth/access', {
      headers: { cookie: 'access_token=a-1' },
    });
    const write = await post('/api/backend/auth/access', SESSION);

    expect([response.status, write.status]).toEqual([200, 404]);
    expect(reached.mock.calls).toEqual([['GET', 'Bearer a-1']]);
  });
});
