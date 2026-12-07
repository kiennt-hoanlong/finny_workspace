// @vitest-environment node
import { http, HttpResponse } from 'msw';

import { server } from '@/test-utils/msw';

import { createApp } from './app';

vi.mock('./logger', () => ({ logger: { error: vi.fn() } }));

const app = createApp();
const API = process.env.API_URL;
const user = { id: 'u-1', name: 'Demo', email: 'demo@example.com', role: 'USER' };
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

describe('GET /api/health', () => {
  it('reports ok with the security headers', async () => {
    const response = await app.request('/api/health');
    expect(response.status).toBe(200);
    expect(response.headers.get('x-frame-options')).toBe('DENY');
  });
});

describe('POST /api/auth/login', () => {
  it('stores the tokens in httpOnly cookies and returns only the user', async () => {
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json({
          success: true,
          data: { user: { ...user, createdAt: 'x' }, accessToken: 'a-1', refreshToken: 'r-1' },
        }),
      ),
    );
    const response = await post('/api/auth/login', { body: credentials });
    expect({ status: response.status, body: await response.json() }).toEqual({
      status: 200,
      body: { user },
    });
    expect(response.headers.getSetCookie()).toEqual([
      expect.stringMatching(/^access_token=a-1;.*HttpOnly/i),
      expect.stringMatching(/^refresh_token=r-1;.*HttpOnly/i),
    ]);
  });

  it('relays a backend lockout with Retry-After and no cookies', async () => {
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json({}, { status: 429, headers: { 'retry-after': '60' } }),
      ),
    );
    const response = await post('/api/auth/login', { body: credentials });
    expect({
      status: response.status,
      retryAfter: response.headers.get('retry-after'),
      cookies: getCookiePairs(response),
    }).toEqual({ status: 429, retryAfter: '60', cookies: [] });
  });

  it('rejects invalid input before calling the backend', async () => {
    const response = await post('/api/auth/login', { body: { email: 'nope', password: 'x' } });
    expect(response.status).toBe(400);
  });

  it('rejects non-JSON requests (CSRF guard)', async () => {
    const response = await post('/api/auth/login', { contentType: 'text/plain' });
    expect(response.status).toBe(415);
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
    expect(response.status).toBe(401);
    expect(response.headers.getSetCookie().join(';')).toContain('Max-Age=0');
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

  it.each(['/api/backend/auth/login', '/api/backend/AUTH/login', '/api/backend/%61uth/refresh'])(
    'does not expose the session endpoints of the backend (%s)',
    async (path) => {
      const response = await post(path);
      expect(response.status).toBe(404);
    },
  );

  it('rejects non-JSON mutations (CSRF guard)', async () => {
    const response = await post('/api/backend/things', { contentType: 'text/plain' });
    expect(response.status).toBe(415);
  });

  it('answers 404 for unknown /api routes', async () => {
    const response = await app.request('/api/nope');
    expect(response.status).toBe(404);
  });
});
