// @vitest-environment node
import {
  CONFIRM_PASSWORD_HEADER,
  EApiErrorCode,
  ELoginNotice,
  IDEMPOTENCY_KEY_HEADER,
  IDEMPOTENCY_KEY_MAX_LENGTH,
  PARTNER_IMPORT_MAX_BODY_BYTES,
  PAYROLL_IMPORT_FILE_FIELD,
  PAYROLL_IMPORT_MONTH_FIELD,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { delay, http, HttpResponse } from 'msw';

import { OWN_UPLOAD_HEADER } from '@/lib/endpoints';
import { server } from '@/test-utils/msw';

import { createApp } from './app';

vi.mock('./logger', () => ({ logger: { error: vi.fn() } }));

const app = createApp();
const API = process.env.API_URL;
const COMPANY_ID = '0b9f4a52-6c1d-4e7a-9a3b-2f5d8c7e1a90';
const user = {
  id: 'u-1',
  name: 'Demo',
  email: 'demo@example.com',
  role: 'USER',
  activeCompany: { id: COMPANY_ID, code: 'HL', name: 'Hoan Long', shortName: null, isActive: true },
  mustChangePassword: false,
  permissions: ['FIN-01.view'],
  rootPermissions: ['FIN-02.view'],
  isAdministrator: false,
  isActiveDirector: false,
  hasResigned: false,
};
const credentials = { email: user.email, password: 'password123' };

const post = (
  path: string,
  { body = {}, cookie = '', contentType = 'application/json' } = {},
): Response | Promise<Response> =>
  app.request(path, {
    method: 'POST',
    headers: { 'content-type': contentType, cookie },
    body: JSON.stringify(body),
  });

const getCookiePairs = (response: Response): string[] =>
  response.headers.getSetCookie().map((cookie) => cookie.split(';')[0] ?? '');

/** The error body this server writes itself: the same shape the backend sends. */
const expectErrorBody = async (
  response: Response,
  expected: { statusCode: number; code: EApiErrorCode; path: string },
): Promise<void> => {
  expect(response.status).toBe(expected.statusCode);
  expect(await response.json()).toEqual({
    success: false,
    ...expected,
    message: expect.any(String),
    timestamp: expect.any(String),
    requestId: response.headers.get('x-request-id'),
  });
};

describe('POST /api/auth/lark/open', () => {
  const tokens = { accessToken: 'access-1', refreshToken: 'refresh-1' };

  it('tells the backend which session the browser holds, and leaves the cookies when it goes on', async () => {
    let sent: unknown;
    server.use(
      http.post(`${API}/auth/lark/open`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ success: true, data: { outcome: 'CONTINUED' } });
      }),
    );

    const response = await post('/api/auth/lark/open', {
      body: { code: 'code-1' },
      cookie: 'access_token=a; refresh_token=held-refresh',
    });

    expect(sent).toEqual({ code: 'code-1', refreshToken: 'held-refresh' });
    expect(await response.json()).toEqual({ outcome: 'CONTINUED' });
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('keeps the tokens of someone signed in through Lark in cookies, and out of the answer', async () => {
    server.use(
      http.post(`${API}/auth/lark/open`, () =>
        HttpResponse.json({
          success: true,
          data: { outcome: 'SIGNED_IN', login: { ...tokens, user, notice: null } },
        }),
      ),
    );

    const response = await post('/api/auth/lark/open', { body: { code: 'code-1' } });

    expect(await response.json()).toEqual({ outcome: 'SIGNED_IN', user, notice: null });
    expect(getCookiePairs(response)).toEqual(['access_token=access-1', 'refresh_token=refresh-1']);
  });

  it('drops the cookies of a session that ended, and passes on the line for the login screen', async () => {
    server.use(
      http.post(`${API}/auth/lark/open`, () =>
        HttpResponse.json({
          success: true,
          data: {
            outcome: 'PASSWORD_NEEDED',
            hint: 'NOT_LINKED',
            ticket: 'ticket-1',
            hasEndedSession: true,
          },
        }),
      ),
    );

    const response = await post('/api/auth/lark/open', {
      body: {},
      cookie: 'access_token=a; refresh_token=r',
    });

    expect(await response.json()).toEqual({
      outcome: 'PASSWORD_NEEDED',
      hint: 'NOT_LINKED',
      ticket: 'ticket-1',
    });
    expect(getCookiePairs(response)).toEqual(['access_token=', 'refresh_token=']);
  });

  it('leaves the cookies alone when the login screen is shown to someone without a session', async () => {
    server.use(
      http.post(`${API}/auth/lark/open`, () =>
        HttpResponse.json({
          success: true,
          data: { outcome: 'PASSWORD_NEEDED', hint: 'NONE', ticket: null, hasEndedSession: false },
        }),
      ),
    );

    const response = await post('/api/auth/lark/open', { body: {} });

    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('relays the refusal of a locked account as it is', async () => {
    const refusal = { success: false, statusCode: 403, code: EApiErrorCode.AccountLocked };
    server.use(
      http.post(`${API}/auth/lark/open`, () => HttpResponse.json(refusal, { status: 403 })),
    );

    const response = await post('/api/auth/lark/open', { body: { code: 'code-1' } });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: EApiErrorCode.AccountLocked });
  });
});

describe('GET /api/health', () => {
  it('reports ok with the security headers', async () => {
    const response = await app.request('/api/health');
    expect(response.status).toBe(200);
    expect(response.headers.get('x-frame-options')).toBe('DENY');
  });
});

describe('POST /api/auth/login', () => {
  it('stores the tokens in httpOnly cookies and returns only the user and the notice', async () => {
    const notice = { code: ELoginNotice.DefaultCompanyInactive, defaultCompanyName: 'Mindra' };
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json({
          success: true,
          data: {
            user: { ...user, createdAt: 'x' },
            notice,
            accessToken: 'a-1',
            refreshToken: 'r-1',
          },
        }),
      ),
    );
    const response = await post('/api/auth/login', { body: credentials });
    expect({ status: response.status, body: await response.json() }).toEqual({
      status: 200,
      body: { user, notice },
    });
    expect(response.headers.getSetCookie()).toEqual([
      expect.stringMatching(/^access_token=a-1;.*HttpOnly/i),
      expect.stringMatching(/^refresh_token=r-1;.*HttpOnly/i),
    ]);
  });

  it.each([
    ['what the backend says', { hasResigned: true }, true],
    ['no, for a backend from before the field', { hasResigned: undefined }, false],
  ])('tells whether the user has resigned: %s (E70)', async (_what, sent, told) => {
    const notice = { code: ELoginNotice.Resigned, defaultCompanyName: null };
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json({
          success: true,
          data: { user: { ...user, ...sent }, notice, accessToken: 'a-1', refreshToken: 'r-1' },
        }),
      ),
    );

    const response = await post('/api/auth/login', { body: credentials });

    expect(await response.json()).toEqual({ user: { ...user, hasResigned: told }, notice });
  });

  it.each([
    ['what the backend says', { isActiveDirector: true }, true],
    ['no, for a backend from before the field', { isActiveDirector: undefined }, false],
  ])('tells whether the user is an active director: %s (US-06 E46)', async (_what, sent, told) => {
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json({
          success: true,
          data: {
            user: { ...user, ...sent },
            notice: null,
            accessToken: 'a-1',
            refreshToken: 'r-1',
          },
        }),
      ),
    );

    const response = await post('/api/auth/login', { body: credentials });

    expect(await response.json()).toEqual({
      user: { ...user, isActiveDirector: told },
      notice: null,
    });
  });

  it('tells no cell at Hoàn Long for a backend from before the field (FIN-02 US-01 E49)', async () => {
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json({
          success: true,
          data: {
            user: { ...user, rootPermissions: undefined },
            notice: null,
            accessToken: 'a-1',
            refreshToken: 'r-1',
          },
        }),
      ),
    );

    const response = await post('/api/auth/login', { body: credentials });

    expect(await response.json()).toEqual({ user: { ...user, rootPermissions: [] }, notice: null });
  });

  it.each([EApiErrorCode.LoginLocked, EApiErrorCode.LoginLockStarted])(
    'relays the backend lockout %s with its body, Retry-After and no cookies',
    async (code) => {
      const lockout = { code, retryAfterSeconds: 60 };
      server.use(
        http.post(`${API}/auth/login`, () =>
          HttpResponse.json(lockout, { status: 429, headers: { 'retry-after': '60' } }),
        ),
      );
      const response = await post('/api/auth/login', { body: credentials });
      expect({
        status: response.status,
        retryAfter: response.headers.get('retry-after'),
        cookies: getCookiePairs(response),
        body: await response.json(),
      }).toEqual({ status: 429, retryAfter: '60', cookies: [], body: lockout });
    },
  );

  it('relays a refused account with its code and no cookies', async () => {
    const refusal = { code: EApiErrorCode.AccountLockedAdministrator };
    server.use(http.post(`${API}/auth/login`, () => HttpResponse.json(refusal, { status: 403 })));
    const response = await post('/api/auth/login', { body: credentials });
    expect({
      status: response.status,
      cookies: getCookiePairs(response),
      body: await response.json(),
    }).toEqual({ status: 403, cookies: [], body: refusal });
  });

  it('passes a malformed email and a short password on, trimmed, for the backend to answer', async () => {
    let receivedBody: unknown = null;
    server.use(
      http.post(`${API}/auth/login`, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json({ code: EApiErrorCode.InvalidCredentials }, { status: 401 });
      }),
    );
    const response = await post('/api/auth/login', { body: { email: ' nope ', password: 'x' } });
    expect(response.status).toBe(401);
    expect(receivedBody).toEqual({ email: 'nope', password: 'x' });
  });

  it.each([
    ['an empty password', { email: user.email, password: '' }],
    ['an email of spaces', { email: '   ', password: 'password123' }],
    ['a missing field', { email: user.email }],
    ['a password that is not text', { email: user.email, password: 12345678 }],
  ])('rejects %s before calling the backend', async (_case, body) => {
    const response = await post('/api/auth/login', { body });
    await expectErrorBody(response, {
      statusCode: 400,
      code: EApiErrorCode.ValidationFailed,
      path: '/api/auth/login',
    });
  });

  it('rejects non-JSON requests (CSRF guard)', async () => {
    const response = await post('/api/auth/login', { contentType: 'text/plain' });
    await expectErrorBody(response, {
      statusCode: 415,
      code: EApiErrorCode.BadRequest,
      path: '/api/auth/login',
    });
  });

  it('answers 502 and sets no cookies when the backend sends an unexpected shape', async () => {
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json({ success: true, data: { accessToken: 'a-1' } }),
      ),
    );
    const response = await post('/api/auth/login', { body: credentials });
    expect(getCookiePairs(response)).toEqual([]);
    await expectErrorBody(response, {
      statusCode: 502,
      code: EApiErrorCode.UpstreamUnavailable,
      path: '/api/auth/login',
    });
  });
});

describe('POST /api/auth/refresh', () => {
  it('replaces both cookies with the rotated pair', async () => {
    server.use(
      http.post(`${API}/auth/refresh`, () =>
        HttpResponse.json({ success: true, data: { accessToken: 'a-2', refreshToken: 'r-2' } }),
      ),
    );
    const response = await post('/api/auth/refresh', { cookie: 'refresh_token=r-1' });
    expect({ status: response.status, cookies: getCookiePairs(response) }).toEqual({
      status: 204,
      cookies: ['access_token=a-2', 'refresh_token=r-2'],
    });
  });

  it('clears the cookies when the refresh token is rejected', async () => {
    server.use(http.post(`${API}/auth/refresh`, () => HttpResponse.json({}, { status: 401 })));
    const response = await post('/api/auth/refresh', { cookie: 'refresh_token=revoked' });
    expect(response.headers.getSetCookie().join(';')).toContain('Max-Age=0');
    await expectErrorBody(response, {
      statusCode: 401,
      code: EApiErrorCode.Unauthenticated,
      path: '/api/auth/refresh',
    });
  });
});

describe('POST /api/auth/logout', () => {
  it('revokes at the backend and clears the cookies', async () => {
    let authorization: string | null = null;
    server.use(
      http.post(`${API}/auth/logout`, ({ request }) => {
        authorization = request.headers.get('authorization');
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const response = await post('/api/auth/logout', { cookie: 'access_token=a-1' });
    expect({ status: response.status, authorization }).toEqual({
      status: 204,
      authorization: 'Bearer a-1',
    });
    expect(getCookiePairs(response)).toEqual(['access_token=', 'refresh_token=']);
  });

  // The access cookie lives 15 minutes and a session 30 without a request: in between, only the
  // refresh cookie is left, and the session still has to end at the backend.
  it.each([
    ['the access cookie is gone', 'refresh_token=r-1'],
    ['the backend refuses the access token', 'access_token=a-old; refresh_token=r-1'],
  ])('ends the session through a refreshed token when %s', async (_case, cookie) => {
    const loggedOutWith: (string | null)[] = [];
    server.use(
      http.post(`${API}/auth/refresh`, () =>
        HttpResponse.json({
          success: true,
          data: { accessToken: 'a-new', refreshToken: 'r-new' },
        }),
      ),
      http.post(`${API}/auth/logout`, ({ request }) => {
        const authorization = request.headers.get('authorization');
        loggedOutWith.push(authorization);
        return new HttpResponse(null, { status: authorization === 'Bearer a-new' ? 204 : 401 });
      }),
    );

    const response = await post('/api/auth/logout', { cookie });

    expect(response.status).toBe(204);
    expect(loggedOutWith.at(-1)).toBe('Bearer a-new');
    expect(getCookiePairs(response)).toEqual(['access_token=', 'refresh_token=']);
  });
});

describe('POST /api/auth/change-password', () => {
  const passwords = { currentPassword: 'old-password1', newPassword: 'new-password1' };
  const session = 'access_token=a-1; refresh_token=r-1';

  it('changes the password with the access token and clears the cookies of the ended session', async () => {
    let seen: { authorization: string | null; body: unknown } = { authorization: null, body: null };
    server.use(
      http.post(`${API}/auth/change-password`, async ({ request }) => {
        seen = { authorization: request.headers.get('authorization'), body: await request.json() };
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const response = await post('/api/auth/change-password', {
      body: { ...passwords, confirmPassword: 'new-password1' },
      cookie: session,
    });
    expect({ status: response.status, seen }).toEqual({
      status: 204,
      seen: { authorization: 'Bearer a-1', body: passwords },
    });
    expect(getCookiePairs(response)).toEqual(['access_token=', 'refresh_token=']);
  });

  it.each([
    [{ code: EApiErrorCode.CurrentPasswordWrong }, 403],
    [{ code: EApiErrorCode.NewPasswordSameAsCurrent }, 400],
    [{ code: EApiErrorCode.LoginLockStarted, retryAfterSeconds: 60 }, 429],
  ])('relays the refusal %j and keeps the session cookies', async (refusal, status) => {
    server.use(
      http.post(`${API}/auth/change-password`, () => HttpResponse.json(refusal, { status })),
    );
    const response = await post('/api/auth/change-password', { body: passwords, cookie: session });
    expect({
      status: response.status,
      cookies: getCookiePairs(response),
      body: await response.json(),
    }).toEqual({ status, cookies: [], body: refusal });
  });

  it.each([
    ['the access cookie is gone', 'refresh_token=r-1'],
    ['the backend refuses the access token', 'access_token=a-old; refresh_token=r-1'],
  ])('changes the password through a refreshed token when %s', async (_case, cookie) => {
    server.use(
      http.post(`${API}/auth/refresh`, () =>
        HttpResponse.json({ success: true, data: { accessToken: 'a-new', refreshToken: 'r-new' } }),
      ),
      http.post(
        `${API}/auth/change-password`,
        ({ request }) =>
          new HttpResponse(null, {
            status: request.headers.get('authorization') === 'Bearer a-new' ? 204 : 401,
          }),
      ),
    );
    const response = await post('/api/auth/change-password', { body: passwords, cookie });
    expect(response.status).toBe(204);
    expect(getCookiePairs(response)).toEqual(['access_token=', 'refresh_token=']);
  });

  it('hands the browser the rotated tokens when the change is refused after a refresh', async () => {
    const refusal = { code: EApiErrorCode.CurrentPasswordWrong };
    server.use(
      http.post(`${API}/auth/refresh`, () =>
        HttpResponse.json({ success: true, data: { accessToken: 'a-new', refreshToken: 'r-new' } }),
      ),
      http.post(`${API}/auth/change-password`, () => HttpResponse.json(refusal, { status: 403 })),
    );
    const response = await post('/api/auth/change-password', {
      body: passwords,
      cookie: 'refresh_token=r-1',
    });
    expect({
      status: response.status,
      cookies: getCookiePairs(response),
      body: await response.json(),
    }).toEqual({
      status: 403,
      cookies: ['access_token=a-new', 'refresh_token=r-new'],
      body: refusal,
    });
    expect(response.headers.getSetCookie()).toEqual([
      expect.stringMatching(/HttpOnly/i),
      expect.stringMatching(/HttpOnly/i),
    ]);
  });

  it('answers 401 and clears the cookies when there is no session left', async () => {
    server.use(http.post(`${API}/auth/refresh`, () => HttpResponse.json({}, { status: 401 })));
    const response = await post('/api/auth/change-password', {
      body: passwords,
      cookie: 'refresh_token=revoked',
    });
    expect(getCookiePairs(response)).toEqual(['access_token=', 'refresh_token=']);
    await expectErrorBody(response, {
      statusCode: 401,
      code: EApiErrorCode.Unauthenticated,
      path: '/api/auth/change-password',
    });
  });

  it.each([
    ['an empty current password', { ...passwords, currentPassword: '' }],
    ['a missing new password', { currentPassword: 'old-password1' }],
    ['a password that is not text', { ...passwords, newPassword: 12345678 }],
  ])('rejects %s before calling the backend', async (_case, body) => {
    const response = await post('/api/auth/change-password', { body, cookie: session });
    await expectErrorBody(response, {
      statusCode: 400,
      code: EApiErrorCode.ValidationFailed,
      path: '/api/auth/change-password',
    });
  });

  it('rejects non-JSON requests (CSRF guard)', async () => {
    const response = await post('/api/auth/change-password', { contentType: 'text/plain' });
    expect(response.status).toBe(415);
  });

  it('is not reachable through the pass-through', async () => {
    const response = await post('/api/backend/auth/change-password', { body: passwords });
    expect(response.status).toBe(404);
  });
});

describe('/api/backend/*', () => {
  it('adds the Bearer header from the access cookie and keeps the query string', async () => {
    let seen: { auth: string | null; query: string | null } = { auth: null, query: null };
    server.use(
      http.get(`${API}/things`, ({ request }) => {
        seen = {
          auth: request.headers.get('authorization'),
          query: new URL(request.url).searchParams.get('q'),
        };
        return HttpResponse.json({ success: true, data: [] });
      }),
    );
    const response = await app.request('/api/backend/things?q=a', {
      headers: { cookie: 'access_token=a-1' },
    });
    expect({ status: response.status, seen }).toEqual({
      status: 200,
      seen: { auth: 'Bearer a-1', query: 'a' },
    });
  });

  it('passes a backend 401 through so the browser can refresh', async () => {
    server.use(http.get(`${API}/things`, () => HttpResponse.json({}, { status: 401 })));
    const response = await app.request('/api/backend/things');
    expect(response.status).toBe(401);
  });

  it('passes on the name the backend gives a file it serves', async () => {
    const disposition =
      'attachment; filename="export.xlsx"; filename*=UTF-8\'\'S%E1%BB%95%20c%C3%A1i.xlsx';
    server.use(
      http.post(`${API}/things/export`, () =>
        HttpResponse.arrayBuffer(new TextEncoder().encode('PK').buffer, {
          headers: {
            'content-type': 'application/vnd.ms-excel',
            'content-disposition': disposition,
          },
        }),
      ),
    );
    const response = await post('/api/backend/things/export');
    expect({
      status: response.status,
      type: response.headers.get('content-type'),
      disposition: response.headers.get('content-disposition'),
      body: await response.text(),
    }).toEqual({ status: 200, type: 'application/vnd.ms-excel', disposition, body: 'PK' });
  });

  it('answers 502 in the error shape when the backend is unreachable', async () => {
    server.use(http.get(`${API}/things`, () => HttpResponse.error()));
    const response = await app.request('/api/backend/things?q=a');
    await expectErrorBody(response, {
      statusCode: 502,
      code: EApiErrorCode.UpstreamUnavailable,
      path: '/things',
    });
  });

  it('answers 504 in the error shape when the backend does not answer in time', async () => {
    server.use(
      http.get(`${API}/things`, async () => {
        await delay('infinite');
        return HttpResponse.json({});
      }),
    );
    const response = await app.request('/api/backend/things');
    await expectErrorBody(response, {
      statusCode: 504,
      code: EApiErrorCode.UpstreamUnavailable,
      path: '/things',
    });
  });

  it.each(['/api/backend/auth/login', '/api/backend/AUTH/login', '/api/backend/%61uth/refresh'])(
    'does not expose the session endpoints of the backend (%s)',
    async (path) => {
      const response = await post(path);
      expect(response.status).toBe(404);
    },
  );

  it('refuses a body larger than the backend takes before the backend sees it', async () => {
    let reached = false;
    server.use(
      http.post(`${API}/partner-imports`, () => {
        reached = true;
        return HttpResponse.json({ success: true, data: {} });
      }),
    );
    const response = await app.request('/api/backend/partner-imports', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: 'x'.repeat(PARTNER_IMPORT_MAX_BODY_BYTES + 1),
    });
    await expectErrorBody(response, {
      statusCode: 413,
      code: EApiErrorCode.PartnerImportTooLarge,
      path: '/api/backend/partner-imports',
    });
    expect(reached).toBe(false);
  });

  it('forwards the working company, the confirmation password and the key of a write', async () => {
    let seen: Record<string, string | null> = {};
    server.use(
      http.post(`${API}/things`, ({ request }) => {
        seen = {
          company: request.headers.get(WORKING_COMPANY_HEADER),
          password: request.headers.get(CONFIRM_PASSWORD_HEADER),
          key: request.headers.get(IDEMPOTENCY_KEY_HEADER),
        };
        return HttpResponse.json({ success: true, data: {} });
      }),
    );
    const response = await app.request('/api/backend/things', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [WORKING_COMPANY_HEADER]: COMPANY_ID,
        [CONFIRM_PASSWORD_HEADER]: 'password123',
        [IDEMPOTENCY_KEY_HEADER]: 'key-1',
      },
      body: '{}',
    });
    expect({ status: response.status, seen }).toEqual({
      status: 200,
      seen: { company: COMPANY_ID, password: 'password123', key: 'key-1' },
    });
  });

  it('sends none of them when the browser sent none', async () => {
    let seen: Record<string, string | null> = {};
    server.use(
      http.post(`${API}/things`, ({ request }) => {
        seen = {
          company: request.headers.get(WORKING_COMPANY_HEADER),
          password: request.headers.get(CONFIRM_PASSWORD_HEADER),
          key: request.headers.get(IDEMPOTENCY_KEY_HEADER),
        };
        return HttpResponse.json({ success: true, data: {} });
      }),
    );
    await post('/api/backend/things');
    expect(seen).toEqual({ company: null, password: null, key: null });
  });

  describe('a file upload', () => {
    // Not valid UTF-8: read as text on the way, they would come out changed.
    const bytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0xff, 0xfe, 0x00, 0x80]);
    const uploadPath = '/api/backend/journal-entries/attachments/upload';

    const composeForm = (): FormData => {
      const form = new FormData();
      form.set('file', new File([bytes], 'hop-dong.pdf', { type: 'application/pdf' }));
      return form;
    };

    const upload = (path: string, headers: Record<string, string>) =>
      app.request(path, { method: 'POST', headers, body: composeForm() });

    it('reaches the backend as it was sent', async () => {
      let received: { name: string; bytes: Uint8Array } | null = null;
      server.use(
        http.post(`${API}/journal-entries/attachments/upload`, async ({ request }) => {
          const file = (await request.formData()).get('file');
          if (file instanceof File) {
            received = { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) };
          }
          return HttpResponse.json({ success: true, data: {} });
        }),
      );

      const response = await upload(uploadPath, { [WORKING_COMPANY_HEADER]: COMPANY_ID });

      expect(response.status).toBe(200);
      expect(received).toEqual({ name: 'hop-dong.pdf', bytes });
    });

    it.each([
      '/fiscal-years/attachments/upload',
      '/cash-sources/attachments/upload',
      '/approvals/attachments/upload',
      '/accounting-regulations/attachments/upload',
    ])('reaches the backend at the upload route %s of a FIN-02 or FIN-21 form', async (route) => {
      let received: string | null = null;
      server.use(
        http.post(`${API}${route}`, async ({ request }) => {
          const file = (await request.formData()).get('file');
          if (file instanceof File) received = file.name;
          return HttpResponse.json({ success: true, data: {} }, { status: 201 });
        }),
      );

      const response = await upload(`/api/backend${route}`, {
        [WORKING_COMPANY_HEADER]: COMPANY_ID,
      });

      expect([response.status, received]).toEqual([201, 'hop-dong.pdf']);
    });

    it('takes the bank document of the caller, who may have no working company (TASK-1353)', async () => {
      const path = '/api/backend/me/payroll-documents';
      let received: string | null = null;
      server.use(
        http.post(`${API}/me/payroll-documents`, async ({ request }) => {
          const file = (await request.formData()).get('file');
          if (file instanceof File) received = file.name;
          return HttpResponse.json({ success: true, data: {} }, { status: 201 });
        }),
      );

      const own = await upload(path, { [OWN_UPLOAD_HEADER]: '1' });
      // A form of another site cannot add the header, and the working company does not stand for it.
      const bare = await upload(path, {});
      const withCompany = await upload(path, { [WORKING_COMPANY_HEADER]: COMPANY_ID });

      expect([own.status, received]).toEqual([201, 'hop-dong.pdf']);
      expect([bare.status, withCompany.status]).toEqual([415, 415]);
    });

    it('takes a payroll file to its import, with the month and the key of the request', async () => {
      let received: unknown = null;
      server.use(
        http.post(`${API}/payroll-imports`, async ({ request }) => {
          const form = await request.formData();
          const file = form.get(PAYROLL_IMPORT_FILE_FIELD);
          received = {
            month: form.get(PAYROLL_IMPORT_MONTH_FIELD),
            file: file instanceof File ? file.name : null,
            key: request.headers.get(IDEMPOTENCY_KEY_HEADER),
          };
          return HttpResponse.json({ success: true, data: {} }, { status: 201 });
        }),
      );
      const body = new FormData();
      body.set(PAYROLL_IMPORT_MONTH_FIELD, '2025-07');
      body.set(PAYROLL_IMPORT_FILE_FIELD, new File([bytes], 'bang-luong-07-2025.xlsx'));

      const response = await app.request('/api/backend/payroll-imports', {
        method: 'POST',
        headers: { [WORKING_COMPANY_HEADER]: COMPANY_ID, [IDEMPOTENCY_KEY_HEADER]: 'key-1' },
        body,
      });

      expect(response.status).toBe(201);
      expect(received).toEqual({
        month: '2025-07',
        file: 'bang-luong-07-2025.xlsx',
        key: 'key-1',
      });
    });

    it.each([
      ['does not name the working company: another site could post it', uploadPath, {}],
      [
        'goes to a route that takes no file',
        '/api/backend/things',
        { [WORKING_COMPANY_HEADER]: COMPANY_ID },
      ],
    ])('is refused when it %s', async (_case, path, headers) => {
      expect((await upload(path, headers)).status).toBe(415);
    });
  });

  it.each([
    ['a working company that is not an id', { [WORKING_COMPANY_HEADER]: 'HL; drop' }],
    [
      'a confirmation password longer than any password',
      { [CONFIRM_PASSWORD_HEADER]: 'x'.repeat(129) },
    ],
    [
      'an idempotency key longer than the backend keeps',
      { [IDEMPOTENCY_KEY_HEADER]: 'x'.repeat(IDEMPOTENCY_KEY_MAX_LENGTH + 1) },
    ],
  ])('rejects %s before calling the backend', async (_case, headers) => {
    const response = await app.request('/api/backend/things', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: '{}',
    });
    await expectErrorBody(response, {
      statusCode: 400,
      code: EApiErrorCode.ValidationFailed,
      path: '/api/backend/things',
    });
  });

  it('lets the browser read its companies and switch the working company', async () => {
    server.use(
      http.get(`${API}/auth/companies`, () => HttpResponse.json({ success: true, data: [] })),
      http.post(`${API}/auth/active-company`, () =>
        HttpResponse.json({ success: true, data: user }),
      ),
    );
    const list = await app.request('/api/backend/auth/companies');
    const change = await post('/api/backend/auth/active-company', {
      body: { companyId: COMPANY_ID },
    });
    expect([list.status, change.status]).toEqual([200, 200]);
  });

  it('lets a guest read which app of Lark a page opened inside Lark asks about (FIN-04 UC-04)', async () => {
    let authorization: string | null = 'unset';
    server.use(
      http.get(`${API}/auth/lark/app`, ({ request }) => {
        authorization = request.headers.get('authorization');
        return HttpResponse.json({ success: true, data: { appId: 'cli_app' } });
      }),
    );

    const response = await app.request('/api/backend/auth/lark/app');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, data: { appId: 'cli_app' } });
    expect(authorization).toBeNull();
    // Only the read is let through: nothing else of the backend under /auth/lark.
    expect((await post('/api/backend/auth/lark/app', { body: {} })).status).toBe(404);
    expect((await post('/api/backend/auth/lark/open', { body: {} })).status).toBe(404);
  });

  it('forwards the profile routes: a PATCH with its body and a DELETE without one (US-05)', async () => {
    let patched: unknown = null;
    let ended = '';
    server.use(
      http.patch(`${API}/me/profile`, async ({ request }) => {
        patched = await request.json();
        return HttpResponse.json({ success: true, data: {} });
      }),
      http.delete(`${API}/me/sessions/:id`, ({ params }) => {
        ended = String(params.id);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const json = { 'content-type': 'application/json', cookie: 'access_token=a-1' };
    const body = { phone: '0912 345 678', defaultCompanyId: null };
    const save = await app.request('/api/backend/me/profile', {
      method: 'PATCH',
      headers: json,
      body: JSON.stringify(body),
    });
    const end = await app.request('/api/backend/me/sessions/s-2', {
      method: 'DELETE',
      headers: json,
    });
    expect({ save: save.status, patched, end: end.status, ended }).toEqual({
      save: 200,
      patched: body,
      end: 204,
      ended: 's-2',
    });
  });

  it('keeps the two company routes to their own method', async () => {
    const list = await post('/api/backend/auth/companies');
    const change = await app.request('/api/backend/auth/active-company');
    expect([list.status, change.status]).toEqual([404, 404]);
  });

  it('rejects non-JSON mutations (CSRF guard)', async () => {
    const response = await post('/api/backend/things', { contentType: 'text/plain' });
    await expectErrorBody(response, {
      statusCode: 415,
      code: EApiErrorCode.BadRequest,
      path: '/api/backend/things',
    });
  });

  it('answers 404 for unknown /api routes', async () => {
    const response = await app.request('/api/nope');
    await expectErrorBody(response, {
      statusCode: 404,
      code: EApiErrorCode.NotFound,
      path: '/api/nope',
    });
  });
});

describe('an error inside this server', () => {
  it('answers 500 in the error shape and keeps the cause to the log', async () => {
    const broken = createApp();
    broken.get('/boom', () => {
      throw new Error('connection string postgres://secret');
    });

    const response = await broken.request('/boom');

    const text = await response.clone().text();
    expect(text).not.toContain('secret');
    await expectErrorBody(response, {
      statusCode: 500,
      code: EApiErrorCode.Internal,
      path: '/boom',
    });
  });
});

describe('the request id', () => {
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

  it('is new for every request, and never the one the browser sent', async () => {
    const send = (): Response | Promise<Response> =>
      app.request('/api/health', { headers: { 'x-request-id': 'chosen-by-the-browser' } });
    const ids = [await send(), await send()].map((response) =>
      response.headers.get('x-request-id'),
    );
    expect(ids).toEqual([expect.stringMatching(UUID), expect.stringMatching(UUID)]);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it.each([
    { method: 'POST', path: '/api/auth/login', backendPath: '/auth/login' },
    { method: 'POST', path: '/api/auth/refresh', backendPath: '/auth/refresh' },
    { method: 'POST', path: '/api/auth/logout', backendPath: '/auth/logout' },
    { method: 'GET', path: '/api/backend/things', backendPath: '/things' },
  ])(
    'reaches the backend on $method $path and comes back to the browser',
    async ({ method, path, backendPath }) => {
      let sentToBackend: string | null = null;
      server.use(
        http.all(`${API}${backendPath}`, ({ request }) => {
          sentToBackend = request.headers.get('x-request-id');
          return HttpResponse.json({}, { status: 401 });
        }),
      );
      const response = await app.request(path, {
        method,
        headers: {
          'content-type': 'application/json',
          cookie: 'access_token=a-1; refresh_token=r-1',
        },
        body: method === 'GET' ? undefined : JSON.stringify(credentials),
      });
      expect(sentToBackend).toMatch(UUID);
      expect(response.headers.get('x-request-id')).toBe(sentToBackend);
    },
  );
});

describe("the browser's description of itself on every backend call", () => {
  const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile Safari';

  const sendWith = async (
    userAgent: string | undefined,
    { method, path, backendPath }: { method: string; path: string; backendPath: string },
  ): Promise<string | null> => {
    let received: string | null = null;
    server.use(
      http.all(`${API}${backendPath}`, ({ request }) => {
        received = request.headers.get('user-agent');
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    await app.request(path, {
      method,
      headers: {
        'content-type': 'application/json',
        cookie: 'access_token=a-1; refresh_token=r-1',
        ...(userAgent === undefined ? {} : { 'user-agent': userAgent }),
      },
      body: method === 'GET' ? undefined : JSON.stringify(credentials),
    });
    return received;
  };

  // The backend keeps it with the session (the device shown in "my sessions") and the audit log.
  describe.each([
    { method: 'POST', path: '/api/auth/login', backendPath: '/auth/login' },
    { method: 'POST', path: '/api/auth/refresh', backendPath: '/auth/refresh' },
    { method: 'POST', path: '/api/auth/logout', backendPath: '/auth/logout' },
    { method: 'GET', path: '/api/backend/things', backendPath: '/things' },
    { method: 'POST', path: '/api/backend/things', backendPath: '/things' },
    {
      method: 'POST',
      path: '/api/backend/departments/d-qc/deactivate/checks',
      backendPath: '/departments/d-qc/deactivate/checks',
    },
  ])('$method $path', (route) => {
    it('forwards what the browser sent', async () => {
      expect(await sendWith(PHONE, route)).toBe(PHONE);
    });

    it('cuts an overlong one instead of passing it on whole', async () => {
      expect(await sendWith('x'.repeat(2000), route)).toHaveLength(512);
    });
  });
});

describe("the browser's address on every backend call", () => {
  // vitest.config.ts sets TRUST_PROXY=10.0.0.0/8: a peer in that range plays nginx.
  const PROXY = '10.0.0.2';
  const BROWSER = '203.0.113.10';
  const FORGED = { 'x-forwarded-for': '198.51.100.66', 'x-real-ip': '198.51.100.66' };

  /** Sends the request as if it arrived on a socket whose peer is `remoteAddress`. */
  const sendFrom = async (
    remoteAddress: string,
    headers: Record<string, string>,
    { method, path, backendPath }: { method: string; path: string; backendPath: string },
  ): Promise<string | null> => {
    let forwardedFor: string | null = null;
    server.use(
      http.all(`${API}${backendPath}`, ({ request }) => {
        forwardedFor = request.headers.get('x-forwarded-for');
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    await app.request(
      path,
      {
        method,
        headers: {
          'content-type': 'application/json',
          cookie: 'access_token=a-1; refresh_token=r-1',
          ...headers,
        },
        body: method === 'GET' ? undefined : JSON.stringify(credentials),
      },
      { incoming: { socket: { remoteAddress } } },
    );
    return forwardedFor;
  };

  describe.each([
    { method: 'POST', path: '/api/auth/login', backendPath: '/auth/login' },
    { method: 'POST', path: '/api/auth/refresh', backendPath: '/auth/refresh' },
    { method: 'POST', path: '/api/auth/logout', backendPath: '/auth/logout' },
    { method: 'GET', path: '/api/backend/things', backendPath: '/things' },
    { method: 'POST', path: '/api/backend/things', backendPath: '/things' },
  ])('$method $path', (route) => {
    it('forwards the address nginx reports', async () => {
      expect(await sendFrom(PROXY, { 'x-forwarded-for': BROWSER }, route)).toBe(BROWSER);
    });

    it('forwards the socket address and drops forged headers when there is no proxy', async () => {
      expect(await sendFrom(BROWSER, FORGED, route)).toBe(BROWSER);
    });
  });
});
