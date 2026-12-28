import { EApiErrorCode, SESSION_USER_HEADER } from '@finny/shared';
import { delay, http, HttpResponse } from 'msw';
import { z } from 'zod';

import { server } from '@/test-utils/msw';

import {
  apiClient,
  apiFileClient,
  bffClient,
  onSessionEnd,
  onSessionUserChanged,
} from './api-client';
import { setSessionUserReader } from './session-user';

const okSchema = z.object({ ok: z.boolean() });
const REFUSAL = { code: EApiErrorCode.SessionUserChanged };
const refuse = (): Response => HttpResponse.json(REFUSAL, { status: 409 });

/** The mark of every request, with its path. */
let seen: [string, string | null][];
const record = ({ request }: { request: Request }): void => {
  seen.push([new URL(request.url).pathname, request.headers.get(SESSION_USER_HEADER)]);
};

const changed = vi.fn();
const ended = vi.fn();
let stops: (() => void)[];
/** Who the tab is open for. */
let userId: string | null;

beforeEach(() => {
  seen = [];
  userId = 'u-1';
  changed.mockClear();
  ended.mockClear();
  stops = [setSessionUserReader(() => userId), onSessionUserChanged(changed), onSessionEnd(ended)];
  server.events.on('request:start', record);
});

afterEach(() => {
  server.events.removeListener('request:start', record);
  stops.forEach((stop) => stop());
});

describe('the mark of the user this tab is open for', () => {
  it('travels with every request: a read, a write, a file, the password, the refresh (H01)', async () => {
    let isRefreshed = false;
    server.use(
      http.all('*/api/backend/things', () => HttpResponse.json({ ok: true })),
      http.post('*/api/auth/change-password', () => HttpResponse.json({ ok: true })),
      http.post('*/api/auth/refresh', () => {
        isRefreshed = true;
        return new HttpResponse(null, { status: 204 });
      }),
      http.get('*/api/backend/late', () =>
        HttpResponse.json({ ok: true }, { status: isRefreshed ? 200 : 401 }),
      ),
    );

    await apiClient('/things', okSchema);
    await apiClient('/things', okSchema, { method: 'POST', body: '{}' });
    await apiFileClient('/things');
    await bffClient('/api/auth/change-password', okSchema, { method: 'POST', body: '{}' });
    await apiClient('/late', okSchema);

    expect(seen).toEqual([
      ['/api/backend/things', 'u-1'],
      ['/api/backend/things', 'u-1'],
      ['/api/backend/things', 'u-1'],
      ['/api/auth/change-password', 'u-1'],
      ['/api/backend/late', 'u-1'],
      ['/api/auth/refresh', 'u-1'],
      ['/api/backend/late', 'u-1'],
    ]);
  });

  it('is left out while the tab knows no user, and once the reader is gone', async () => {
    server.use(http.get('*/api/backend/things', () => HttpResponse.json({ ok: true })));

    userId = null;
    await apiClient('/things', okSchema);
    userId = 'u-1';
    stops.forEach((stop) => stop());
    await apiClient('/things', okSchema);

    expect(seen.map(([, mark]) => mark)).toEqual([null, null]);
  });

  it('stays on a request sent again after a refresh, whoever logged in in this tab since', async () => {
    let isRefreshed = false;
    server.use(
      http.post('*/api/auth/refresh', () => {
        isRefreshed = true;
        userId = 'u-2';
        return new HttpResponse(null, { status: 204 });
      }),
      http.post('*/api/backend/things', () =>
        isRefreshed ? refuse() : HttpResponse.json({}, { status: 401 }),
      ),
    );

    await expect(
      apiClient('/things', okSchema, { method: 'POST', body: '{}' }),
    ).rejects.toMatchObject(REFUSAL);

    expect(seen.at(-1)).toEqual(['/api/backend/things', 'u-1']);
    // Of the one before: nothing to tell the tab of the user it is open for now.
    expect(changed).not.toHaveBeenCalled();
  });
});

describe('a refusal because the session is of another user', () => {
  it.each([
    ['a request to the backend', () => apiClient('/things', okSchema)],
    ['a file', () => apiFileClient('/things')],
    [
      'a request to the server of this app',
      () => bffClient('/api/auth/change-password', okSchema, { method: 'POST', body: '{}' }),
    ],
  ])('is announced, and is no end of the session: %s (E07, E20)', async (_what, request) => {
    server.use(
      http.get('*/api/backend/things', refuse),
      http.post('*/api/auth/change-password', refuse),
    );

    await expect(request()).rejects.toMatchObject({ status: 409, ...REFUSAL });

    expect(changed).toHaveBeenCalledTimes(1);
    expect(ended).not.toHaveBeenCalled();
    expect(seen).toHaveLength(1);
  });

  it('is announced when the refresh is what was refused', async () => {
    server.use(
      http.get('*/api/backend/things', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/api/auth/refresh', refuse),
    );

    await expect(apiClient('/things', okSchema)).rejects.toMatchObject(REFUSAL);

    expect(changed).toHaveBeenCalledTimes(1);
    expect(ended).not.toHaveBeenCalled();
  });

  it('is not what another conflict says, such as a company changed in another tab (H08)', async () => {
    const code = EApiErrorCode.WorkingCompanyChanged;
    server.use(
      http.post('*/api/backend/things', () => HttpResponse.json({ code }, { status: 409 })),
    );

    await expect(
      apiClient('/things', okSchema, { method: 'POST', body: '{}' }),
    ).rejects.toMatchObject({ code });

    expect(changed).not.toHaveBeenCalled();
  });
});

it('sends the logout while the refresh of another tab holds its lock (E16)', async () => {
  // Never given: as when another tab waits for the answer to its own refresh.
  const request = vi.fn(async () => delay('infinite'));
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  server.use(
    http.get('*/api/backend/things', () => HttpResponse.json({}, { status: 401 })),
    http.post('*/api/auth/logout', () => HttpResponse.json({ ok: true })),
  );
  try {
    void apiClient('/things', okSchema);
    await vi.waitFor(() => expect(request).toHaveBeenCalled());

    await expect(
      bffClient('/api/auth/logout', okSchema, { method: 'POST', body: '{}' }),
    ).resolves.toEqual({ ok: true });
  } finally {
    Reflect.deleteProperty(navigator, 'locks');
  }
});
