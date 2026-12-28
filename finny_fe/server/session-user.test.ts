// @vitest-environment node
import {
  EApiErrorCode,
  ELoginNotice,
  PARTNER_IMPORT_MAX_BODY_BYTES,
  SESSION_USER_HEADER,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { delay, http, HttpResponse } from 'msw';

import { server } from '@/test-utils/msw';

import { createApp } from './app';
import { logger } from './logger';

vi.mock('./logger', () => ({ logger: { error: vi.fn(), info: vi.fn() } }));

const app = createApp();
const API = process.env.API_URL;
const USER_A = '3f1c2b7e-5a4d-4c8b-9e6f-1a2b3c4d5e6f';
const USER_B = '8d7e6f5a-4b3c-4d2e-8f1a-0b9c8d7e6f5a';
const COMPANY_ID = '0b9f4a52-6c1d-4e7a-9a3b-2f5d8c7e1a90';
const JSON_TYPE = { 'content-type': 'application/json' };

const EXPIRY = Math.floor(Date.now() / 1000) + 900;

/** A token as the backend signs it: `sub` is the user, `sid` the session. */
const composeToken = (sub: string, sid = 's-1'): string =>
  ['{"alg":"HS256","typ":"JWT"}', JSON.stringify({ sub, sid, exp: EXPIRY }), 'signature']
    .map((part) => Buffer.from(part).toString('base64url'))
    .join('.');

const accessOf = (user: string, sid?: string): string => `access_token=${composeToken(user, sid)}`;
const refreshOf = (user: string, sid?: string): string =>
  `refresh_token=${composeToken(user, sid)}`;
const sessionOf = (user: string, sid?: string): string =>
  `${accessOf(user, sid)}; ${refreshOf(user, sid)}`;

/** Every call the backend gets, as "POST /things". It answers each with 200, unless told otherwise. */
let reached: string[];

beforeEach(() => {
  reached = [];
  vi.mocked(logger.info).mockClear();
  server.use(
    http.all(`${API}/*`, ({ request }) => {
      reached.push(`${request.method} ${new URL(request.url).pathname}`);
      return HttpResponse.json({ success: true, data: { secret: 'of the session' } });
    }),
  );
});

interface ISent {
  method?: string;
  mark?: string;
  cookie?: string;
  headers?: Record<string, string>;
  body?: BodyInit;
}

const send = async (path: string, sent: ISent = {}): Promise<Response> => {
  const { method = 'GET', mark, cookie = '', headers = JSON_TYPE, body = '{}' } = sent;
  return app.request(path, {
    method,
    headers: { ...headers, cookie, ...(mark === undefined ? {} : { [SESSION_USER_HEADER]: mark }) },
    body: method === 'GET' ? undefined : body,
  });
};

const expectRefused = async (response: Response): Promise<void> => {
  expect(response.status).toBe(409);
  expect(response.headers.getSetCookie()).toEqual([]);
  await expect(response.json()).resolves.toMatchObject({
    success: false,
    code: EApiErrorCode.SessionUserChanged,
    requestId: response.headers.get('x-request-id'),
  });
  expect(reached).toEqual([]);
};

const PASSWORDS = JSON.stringify({
  currentPassword: 'old-password1',
  newPassword: 'new-password1',
});

describe('a request of a tab opened for another user than the cookies belong to', () => {
  it.each([
    ['a read (R07)', '/api/backend/things', {}],
    ['the check of the session (H02)', '/api/backend/auth/session', {}],
    ['a write (H01)', '/api/backend/things', { method: 'POST' }],
    ['a refresh (R02)', '/api/auth/refresh', { method: 'POST' }],
    [
      'a change of password (E20)',
      '/api/auth/change-password',
      { method: 'POST', body: PASSWORDS },
    ],
  ])('is refused before the backend hears of it: %s', async (_what, path, sent) => {
    await expectRefused(await send(path, { ...sent, mark: USER_A, cookie: sessionOf(USER_B) }));
  });

  it.each([
    ['a write', '/api/backend/things'],
    ['a refresh', '/api/auth/refresh'],
  ])(
    'is refused by the refresh token alone, once the access token ran out: %s (E01)',
    async (_what, path) => {
      await expectRefused(
        await send(path, { method: 'POST', mark: USER_A, cookie: refreshOf(USER_B) }),
      );
    },
  );

  it.each([USER_A, USER_B])(
    'is refused when the two cookies belong to two users, whichever the tab is of (E12)',
    async (mark) => {
      const cookie = `${accessOf(USER_A)}; ${refreshOf(USER_B)}`;
      await expectRefused(await send('/api/backend/things', { mark, cookie }));
    },
  );

  it('is refused before its body is read or measured (E06)', async () => {
    const response = await send('/api/backend/journal-entries/attachments/upload', {
      method: 'POST',
      mark: USER_A,
      cookie: sessionOf(USER_B),
      headers: {
        'content-type': 'multipart/form-data; boundary=x',
        [WORKING_COMPANY_HEADER]: COMPANY_ID,
      },
      body: 'x'.repeat(PARTNER_IMPORT_MAX_BODY_BYTES + 1),
    });
    await expectRefused(response);
  });

  it('leaves one line in the log, naming nobody (R06)', async () => {
    const cookie = sessionOf(USER_B);
    const response = await send('/api/backend/things?q=pen', { mark: USER_A, cookie });

    expect(vi.mocked(logger.info).mock.calls).toEqual([
      [
        {
          requestId: response.headers.get('x-request-id'),
          method: 'GET',
          path: '/api/backend/things',
        },
        'session.user_changed',
      ],
    ]);
  });

  it('leaves the ids of the address out of the log (R06)', async () => {
    await send(`/api/backend/users/${USER_A}/sessions`, {
      mark: USER_A,
      cookie: sessionOf(USER_B),
    });

    expect(vi.mocked(logger.info).mock.calls[0]?.[0]).toMatchObject({
      path: '/api/backend/users/:id/sessions',
    });
  });
});

describe('a request whose mark is not the id of a user (R01)', () => {
  it.each(['/api/backend/things', '/api/auth/refresh'])('is refused at %s', async (path) => {
    const response = await send(path, {
      method: 'POST',
      mark: 'someone',
      cookie: sessionOf(USER_A),
    });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ code: EApiErrorCode.ValidationFailed });
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(reached).toEqual([]);
  });
});

describe('a request of the user the cookies belong to', () => {
  it('goes to the backend, without the mark (H09)', async () => {
    let mark: string | null = 'not called';
    server.use(
      http.post(`${API}/things`, ({ request }) => {
        mark = request.headers.get(SESSION_USER_HEADER);
        return HttpResponse.json({ success: true, data: {} });
      }),
    );

    const response = await send('/api/backend/things', {
      method: 'POST',
      mark: USER_A,
      cookie: sessionOf(USER_A),
    });

    expect([response.status, mark]).toEqual([200, null]);
    expect(logger.info).not.toHaveBeenCalled();
  });

  it('goes on in another session of the same user (E13)', async () => {
    const cookie = sessionOf(USER_A, 's-2');
    expect((await send('/api/backend/things', { mark: USER_A, cookie })).status).toBe(200);
    expect(reached).toEqual(['GET /things']);
  });

  it('refreshes a session whose access token ran out (E02)', async () => {
    const tokens = { accessToken: composeToken(USER_A), refreshToken: composeToken(USER_A) };
    server.use(
      http.post(`${API}/auth/refresh`, () => HttpResponse.json({ success: true, data: tokens })),
    );
    const cookie = refreshOf(USER_A);
    const response = await send('/api/auth/refresh', { method: 'POST', mark: USER_A, cookie });

    expect(response.status).toBe(204);
    expect(response.headers.getSetCookie()).toHaveLength(2);
  });

  it('gets the failures of the backend as they are (R03)', async () => {
    const sent = { mark: USER_A, cookie: sessionOf(USER_A) };
    server.use(http.get(`${API}/things`, () => HttpResponse.json({}, { status: 500 })));
    expect((await send('/api/backend/things', sent)).status).toBe(500);

    server.use(
      http.get(`${API}/things`, async () => {
        await delay('infinite');
        return HttpResponse.json({});
      }),
    );
    expect((await send('/api/backend/things', sent)).status).toBe(504);
  });

  it('is left to the backend when a cookie names nobody (R08)', async () => {
    server.use(http.get(`${API}/things`, () => HttpResponse.json({}, { status: 401 })));
    const notJson = Buffer.from('not json').toString('base64url');
    const cookies = [
      'a-1',
      `x.${notJson}.x`,
      `x.${Buffer.from('{"sub":7}').toString('base64url')}.x`,
    ];

    const statuses = await Promise.all(
      cookies.map(async (token) => {
        const cookie = `access_token=${token}`;
        return (await send('/api/backend/things', { mark: USER_A, cookie })).status;
      }),
    );

    expect(statuses).toEqual([401, 401, 401]);
  });

  it('goes on without a cookie to compare with (E22)', async () => {
    server.use(http.get(`${API}/things`, () => HttpResponse.json({}, { status: 401 })));
    expect((await send('/api/backend/things', { mark: USER_A })).status).toBe(401);
  });
});

/** What GET /auth/me says of the three kinds of session that are limited in some way. */
const NO_COMPANY = { activeCompany: null, mustChangePassword: false, hasResigned: false };
const RESIGNED = { ...NO_COMPANY, hasResigned: true };
const TEMPORARY = { ...NO_COMPANY, mustChangePassword: true };

describe.each([
  ['no working company', NO_COMPANY, EApiErrorCode.PermissionDenied],
  ['someone who resigned', RESIGNED, EApiErrorCode.ResignedProfileOnly],
  ['a temporary password', TEMPORARY, EApiErrorCode.PasswordChangeRequired],
])('a session with %s (E11)', (_kind, state, code) => {
  const sent = { mark: USER_A, cookie: sessionOf(USER_A) };

  it('reads who it is, and is refused by the backend alone, with its code', async () => {
    const me = { success: true, data: { id: USER_A, ...state } };
    server.use(
      http.get(`${API}/auth/me`, () => HttpResponse.json(me)),
      http.get(`${API}/things`, () => HttpResponse.json({ code }, { status: 403 })),
    );

    const read = await send('/api/backend/auth/me', sent);
    const refused = await send('/api/backend/things', sent);

    expect(read.status).toBe(200);
    await expect(read.json()).resolves.toEqual(me);
    expect(refused.status).toBe(403);
    await expect(refused.json()).resolves.toEqual({ code });
  });

  it('changes its password and logs out', async () => {
    server.use(
      http.post(`${API}/auth/:action`, ({ params }) => {
        reached.push(String(params.action));
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const change = { ...sent, method: 'POST', body: PASSWORDS };

    const changed = await send('/api/auth/change-password', change);
    const loggedOut = await send('/api/auth/logout', { ...sent, method: 'POST' });

    expect([changed.status, loggedOut.status]).toEqual([204, 204]);
    expect(reached).toEqual(['change-password', 'logout']);
  });
});

describe('a request without a mark (E09)', () => {
  it.each([
    ['the first read of a page just loaded', '/api/backend/auth/me', 'GET'],
    ['a write of a tab on the version before', '/api/backend/things', 'POST'],
  ])('goes to the backend as before: %s', async (_what, path, method) => {
    const response = await send(path, { method, cookie: sessionOf(USER_B) });

    expect(response.status).toBe(200);
    expect(reached).toHaveLength(1);
  });
});

describe('the two routes that never compare', () => {
  it('logs out whoever the cookies belong to (H04)', async () => {
    let authorization: string | null = null;
    server.use(
      http.post(`${API}/auth/logout`, ({ request }) => {
        authorization = request.headers.get('authorization');
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const response = await send('/api/auth/logout', {
      method: 'POST',
      mark: USER_A,
      cookie: sessionOf(USER_B),
    });

    expect([response.status, authorization]).toEqual([204, `Bearer ${composeToken(USER_B)}`]);
    expect(response.headers.getSetCookie().join(';')).toMatch(/access_token=;.*refresh_token=;/);
  });

  it('logs in over the session of someone else (H06)', async () => {
    const data = {
      user: {
        id: USER_A,
        name: 'Demo',
        email: 'demo@example.com',
        role: 'USER',
        permissions: [],
        isAdministrator: false,
        ...NO_COMPANY,
      },
      notice: { code: ELoginNotice.NoActiveRole, defaultCompanyName: null },
      accessToken: composeToken(USER_A),
      refreshToken: composeToken(USER_A),
    };
    server.use(http.post(`${API}/auth/login`, () => HttpResponse.json({ success: true, data })));

    const response = await send('/api/auth/login', {
      method: 'POST',
      mark: USER_A,
      cookie: sessionOf(USER_B),
      body: JSON.stringify({ email: 'demo@example.com', password: 'password123' }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie()).toHaveLength(2);
  });
});

describe('the guards of before (R04)', () => {
  const GUARDED: [string, string, ISent, number][] = [
    [
      'a write that is not JSON',
      '/api/backend/things',
      { method: 'POST', headers: { 'content-type': 'text/plain' } },
      415,
    ],
    [
      'an upload that names no working company',
      '/api/backend/journal-entries/attachments/upload',
      { method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=x' } },
      415,
    ],
    ['a route of the session not listed', '/api/backend/auth/login', { method: 'POST' }, 404],
  ];

  it.each(GUARDED)('refuse %s, with the mark or without', async (_what, path, sent, status) => {
    const cookie = sessionOf(USER_A);
    const marked = await send(path, { ...sent, cookie, mark: USER_A });
    const bare = await send(path, { ...sent, cookie });

    expect([marked.status, bare.status]).toEqual([status, status]);
    expect(reached).toEqual([]);
  });

  it.each(GUARDED)('refuse %s of another user too', async (_what, path, sent) => {
    await expectRefused(await send(path, { ...sent, cookie: sessionOf(USER_B), mark: USER_A }));
  });
});
