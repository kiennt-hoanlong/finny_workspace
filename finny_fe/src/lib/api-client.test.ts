import { http, HttpResponse } from 'msw';

import { server } from '@/test-utils/msw';

import { apiClient, bffClient } from './api-client';
import { ApiError } from './http';

describe('apiClient', () => {
  it('returns the parsed JSON body', async () => {
    server.use(http.get('*/ping', () => HttpResponse.json({ pong: true })));
    await expect(apiClient('/ping')).resolves.toEqual({ pong: true });
  });

  it('throws ApiError with status and body on failure', async () => {
    server.use(http.get('*/ping', () => HttpResponse.json({ error: 'NOPE' }, { status: 418 })));
    await expect(apiClient('/ping')).rejects.toMatchObject({
      constructor: ApiError,
      status: 418,
      body: { error: 'NOPE' },
    });
  });

  it('refreshes the session once on 401 and retries the request', async () => {
    let attempts = 0;
    server.use(
      http.get('*/me-data', () => {
        attempts += 1;
        return attempts === 1
          ? HttpResponse.json({}, { status: 401 })
          : HttpResponse.json({ ok: true });
      }),
      http.post('*/api/auth/refresh', () => new HttpResponse(null, { status: 204 })),
    );
    await expect(apiClient('/me-data')).resolves.toEqual({ ok: true });
  });

  it('surfaces 401 when the refresh fails', async () => {
    server.use(
      http.get('*/me-data', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/api/auth/refresh', () => HttpResponse.json({}, { status: 401 })),
    );
    await expect(apiClient('/me-data')).rejects.toMatchObject({ status: 401 });
  });

  it('shares one refresh between concurrent 401s', async () => {
    let refreshCalls = 0;
    let isRefreshed = false;
    server.use(
      http.get('*/me-data', () =>
        isRefreshed ? HttpResponse.json({ ok: true }) : HttpResponse.json({}, { status: 401 }),
      ),
      http.post('*/api/auth/refresh', () => {
        refreshCalls += 1;
        isRefreshed = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await Promise.all([apiClient('/me-data'), apiClient('/me-data')]);
    expect(refreshCalls).toBe(1);
  });

  it('does not try to refresh when the login itself returns 401', async () => {
    const refresh = vi.fn();
    server.use(
      http.post('*/api/auth/login', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/api/auth/refresh', () => {
        refresh();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await expect(
      bffClient('/api/auth/login', { method: 'POST', body: '{}' }),
    ).rejects.toMatchObject({
      status: 401,
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('calls the backend through the same-origin pass-through and unwraps the envelope', async () => {
    server.use(
      http.get('*/api/backend/things', () =>
        HttpResponse.json({ success: true, data: [{ id: 1 }] }),
      ),
    );
    await expect(apiClient('/things')).resolves.toEqual([{ id: 1 }]);
  });

  it('keeps the pagination meta of a list response', async () => {
    const meta = { page: 1, limit: 5, total: 1, totalPages: 1 };
    server.use(
      http.get('*/api/backend/paged', () =>
        HttpResponse.json({ success: true, data: [{ id: 1 }], meta }),
      ),
    );
    await expect(apiClient('/paged')).resolves.toEqual({ items: [{ id: 1 }], meta });
  });
});
