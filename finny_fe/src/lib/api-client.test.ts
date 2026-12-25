import { EApiErrorCode } from '@finny/shared';
import { delay, http, HttpResponse } from 'msw';
import { z } from 'zod';

import { server } from '@/test-utils/msw';

import {
  apiClient,
  apiFileClient,
  apiNamedFileClient,
  bffClient,
  onPasswordChangeRequired,
  onResignedProfileOnly,
  onSessionEnd,
  REQUEST_TIMEOUT_MS,
} from './api-client';
import { ApiContractError } from './api-contract-error';
import { ApiError } from './api-error';
import { NetworkError } from './network-error';
import { paginatedSchema } from './schemas';

const pongSchema = z.object({ pong: z.boolean() });
const okSchema = z.object({ ok: z.boolean() });
const thingSchema = z.object({ id: z.number() });

describe('apiClient', () => {
  it('returns the body the schema describes, without fields it does not list', async () => {
    server.use(http.get('*/ping', () => HttpResponse.json({ pong: true, internal: 'x' })));
    await expect(apiClient('/ping', pongSchema)).resolves.toEqual({ pong: true });
  });

  it('throws ApiContractError when the body is not what the schema describes', async () => {
    server.use(http.get('*/ping', () => HttpResponse.json({ pong: 'yes' })));
    await expect(apiClient('/ping', pongSchema)).rejects.toBeInstanceOf(ApiContractError);
  });

  it('throws ApiError with the status, the code and the body on failure', async () => {
    const body = { code: EApiErrorCode.EmailTaken, message: 'Email already in use' };
    server.use(http.get('*/ping', () => HttpResponse.json(body, { status: 409 })));
    await expect(apiClient('/ping', pongSchema)).rejects.toMatchObject({
      constructor: ApiError,
      status: 409,
      code: EApiErrorCode.EmailTaken,
      body,
    });
  });

  it.each([
    ['a body without a code', {}],
    ['a code this app does not know', { code: 'SOMETHING_NEW' }],
    ['a body that is not JSON', '<html>Bad gateway</html>'],
  ])('takes the code from the status for %s', async (_case, body) => {
    server.use(
      http.get('*/ping', () =>
        typeof body === 'string'
          ? HttpResponse.text(body, { status: 403 })
          : HttpResponse.json(body, { status: 403 }),
      ),
    );
    await expect(apiClient('/ping', pongSchema)).rejects.toMatchObject({
      code: EApiErrorCode.Forbidden,
    });
  });

  it('keeps how long a 429 asks to wait', async () => {
    server.use(
      http.get('*/ping', () =>
        HttpResponse.json(
          { code: EApiErrorCode.LoginLocked, retryAfterSeconds: 120 },
          { status: 429 },
        ),
      ),
    );
    await expect(apiClient('/ping', pongSchema)).rejects.toMatchObject({
      code: EApiErrorCode.LoginLocked,
      retryAfterSeconds: 120,
    });
  });

  it('keeps the request id of a failed response, from its body', async () => {
    const body = { code: EApiErrorCode.Internal, requestId: 'id-in-the-body' };
    server.use(
      http.get('*/ping', () =>
        HttpResponse.json(body, { status: 500, headers: { 'x-request-id': 'id-in-the-header' } }),
      ),
    );
    await expect(apiClient('/ping', pongSchema)).rejects.toMatchObject({
      requestId: 'id-in-the-body',
    });
  });

  it('takes the request id from the header when the body is not in the error shape', async () => {
    server.use(
      http.get('*/ping', () =>
        HttpResponse.text('<html>Bad gateway</html>', {
          status: 502,
          headers: { 'x-request-id': 'id-in-the-header' },
        }),
      ),
    );
    await expect(apiClient('/ping', pongSchema)).rejects.toMatchObject({
      requestId: 'id-in-the-header',
    });
  });

  it('has no request id when the response names none', async () => {
    server.use(http.get('*/ping', () => HttpResponse.json({}, { status: 500 })));
    const error: unknown = await apiClient('/ping', pongSchema).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).requestId).toBeUndefined();
  });

  describe('a request that gets no answer', () => {
    const neverAnswers = http.get('*/ping', async () => {
      await delay('infinite');
      return HttpResponse.json({ pong: true });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('is aborted after REQUEST_TIMEOUT_MS and rejects with a TimeoutError', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      server.use(neverAnswers);

      const outcome = apiClient('/ping', pongSchema).catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);

      await expect(outcome).resolves.toMatchObject({ name: 'TimeoutError' });
    });

    it('is still waiting just before REQUEST_TIMEOUT_MS', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      server.use(neverAnswers);
      let settled = false;

      const outcome = apiClient('/ping', pongSchema)
        .catch(() => undefined)
        .finally(() => {
          settled = true;
        });
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1);

      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await outcome;
      expect(settled).toBe(true);
    });

    it('waits as long as the call asks for, past REQUEST_TIMEOUT_MS, then times out', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      server.use(neverAnswers);
      const timeoutMs = REQUEST_TIMEOUT_MS * 3;
      let outcome: unknown = 'waiting';

      const request = apiClient('/ping', pongSchema, { timeoutMs }).catch((error: unknown) => {
        outcome = error;
      });
      await vi.advanceTimersByTimeAsync(timeoutMs - 1);
      expect(outcome).toBe('waiting');
      await vi.advanceTimersByTimeAsync(1);
      await request;

      expect(outcome).toMatchObject({ name: 'TimeoutError' });
    });

    it("ends when the caller's own signal is aborted", async () => {
      server.use(neverAnswers);
      const controller = new AbortController();

      const outcome = apiClient('/ping', pongSchema, { signal: controller.signal });
      controller.abort();

      await expect(outcome).rejects.toMatchObject({ name: 'AbortError' });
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
    await expect(apiClient('/me-data', okSchema)).resolves.toEqual({ ok: true });
  });

  it('surfaces 401 when the refresh fails', async () => {
    server.use(
      http.get('*/me-data', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/api/auth/refresh', () => HttpResponse.json({}, { status: 401 })),
    );
    await expect(apiClient('/me-data', okSchema)).rejects.toMatchObject({
      status: 401,
      code: EApiErrorCode.Unauthenticated,
    });
  });

  it('announces the end of the session when the 401 stays after the refresh attempt', async () => {
    const listener = vi.fn();
    const stopListening = onSessionEnd(listener);
    server.use(
      http.get('*/me-data', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/api/auth/refresh', () => HttpResponse.json({}, { status: 401 })),
    );
    await expect(apiClient('/me-data', okSchema)).rejects.toMatchObject({ status: 401 });
    expect(listener).toHaveBeenCalledTimes(1);

    stopListening();
    await expect(apiClient('/me-data', okSchema)).rejects.toMatchObject({ status: 401 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('does not announce the end of the session for a refreshed session or a refused login', async () => {
    const listener = vi.fn();
    const stopListening = onSessionEnd(listener);
    let isRefreshed = false;
    server.use(
      http.get('*/me-data', () =>
        isRefreshed ? HttpResponse.json({ ok: true }) : HttpResponse.json({}, { status: 401 }),
      ),
      http.post('*/api/auth/refresh', () => {
        isRefreshed = true;
        return new HttpResponse(null, { status: 204 });
      }),
      http.post('*/api/auth/login', () => HttpResponse.json({}, { status: 401 })),
    );
    await apiClient('/me-data', okSchema);
    await expect(
      bffClient('/api/auth/login', okSchema, { method: 'POST', body: '{}' }),
    ).rejects.toMatchObject({ status: 401 });
    stopListening();
    expect(listener).not.toHaveBeenCalled();
  });

  it('announces that the user has resigned, whichever way the refused request was sent (E73)', async () => {
    const listener = vi.fn();
    const stopListening = onResignedProfileOnly(listener);
    const refuse = (path: string, code: EApiErrorCode): void =>
      server.use(http.get(path, () => HttpResponse.json({ code }, { status: 403 })));
    refuse('*/me-data', EApiErrorCode.ResignedProfileOnly);
    refuse('*/other-data', EApiErrorCode.PermissionDenied);

    await expect(apiClient('/other-data', okSchema)).rejects.toMatchObject({ status: 403 });
    await expect(apiFileClient('/other-data')).rejects.toMatchObject({ status: 403 });
    expect(listener).not.toHaveBeenCalled();

    const refusal = { code: EApiErrorCode.ResignedProfileOnly };
    await expect(apiClient('/me-data', okSchema)).rejects.toMatchObject(refusal);
    await expect(apiFileClient('/me-data')).rejects.toMatchObject(refusal);
    await expect(apiNamedFileClient('/me-data')).rejects.toMatchObject(refusal);
    expect(listener).toHaveBeenCalledTimes(3);

    stopListening();
    await expect(apiClient('/me-data', okSchema)).rejects.toMatchObject(refusal);
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('announces that the password must be changed, and only for that refusal', async () => {
    const listener = vi.fn();
    const stopListening = onPasswordChangeRequired(listener);
    server.use(
      http.get('*/me-data', () =>
        HttpResponse.json({ code: EApiErrorCode.PasswordChangeRequired }, { status: 403 }),
      ),
      http.get('*/other-data', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );
    await expect(apiClient('/other-data', okSchema)).rejects.toMatchObject({ status: 403 });
    expect(listener).not.toHaveBeenCalled();
    await expect(apiClient('/me-data', okSchema)).rejects.toMatchObject({
      code: EApiErrorCode.PasswordChangeRequired,
    });
    expect(listener).toHaveBeenCalledTimes(1);

    stopListening();
    await expect(apiClient('/me-data', okSchema)).rejects.toMatchObject({ status: 403 });
    expect(listener).toHaveBeenCalledTimes(1);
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
    await Promise.all([apiClient('/me-data', okSchema), apiClient('/me-data', okSchema)]);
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
      bffClient('/api/auth/login', okSchema, { method: 'POST', body: '{}' }),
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
    await expect(apiClient('/things', z.array(thingSchema))).resolves.toEqual([{ id: 1 }]);
  });

  it('keeps the pagination meta of a list response', async () => {
    const meta = { page: 1, limit: 5, total: 1, totalPages: 1 };
    server.use(
      http.get('*/api/backend/paged', () =>
        HttpResponse.json({ success: true, data: [{ id: 1 }], meta }),
      ),
    );
    await expect(apiClient('/paged', paginatedSchema(thingSchema))).resolves.toEqual({
      items: [{ id: 1 }],
      meta,
    });
  });
});

describe('a connection that is lost', () => {
  /** The answer starts, then the connection drops before its body is all here. */
  const cutBody = (): HttpResponse<ReadableStream> =>
    new HttpResponse(
      new ReadableStream({
        start: (controller) => controller.error(new TypeError('network error')),
      }),
      { headers: { 'content-disposition': 'attachment; filename="things.xlsx"' } },
    );

  it.each([
    ['no answer came', () => HttpResponse.error()],
    ['the answer was cut', cutBody],
  ])('rejects with a NetworkError when %s', async (_case, answer) => {
    server.use(http.get('*/ping', answer));

    await expect(apiClient('/ping', pongSchema)).rejects.toBeInstanceOf(NetworkError);
    await expect(apiFileClient('/ping')).rejects.toBeInstanceOf(NetworkError);
    await expect(apiNamedFileClient('/ping')).rejects.toBeInstanceOf(NetworkError);
  });
});

describe('apiNamedFileClient', () => {
  const EXPORT_REQUEST = { method: 'POST', body: '{}' };
  const answerFile = (headers: Record<string, string>) =>
    server.use(
      http.post('*/api/backend/things/export', () =>
        HttpResponse.arrayBuffer(new TextEncoder().encode('PK').buffer, { headers }),
      ),
    );

  it('returns the bytes of the file and the name its header gives it', async () => {
    answerFile({ 'content-disposition': 'attachment; filename="things.xlsx"' });

    const { blob, fileName } = await apiNamedFileClient('/things/export', EXPORT_REQUEST);

    expect(fileName).toBe('things.xlsx');
    expect(blob.size).toBe(2);
  });

  it('rejects with the ApiError of a refusal', async () => {
    server.use(
      http.post('*/api/backend/things/export', () =>
        HttpResponse.json({ code: EApiErrorCode.LedgerExportEmpty }, { status: 422 }),
      ),
    );

    await expect(apiNamedFileClient('/things/export', EXPORT_REQUEST)).rejects.toMatchObject({
      status: 422,
      code: EApiErrorCode.LedgerExportEmpty,
    });
  });

  it('throws ApiContractError for a file that comes without a name', async () => {
    answerFile({ 'content-type': 'application/octet-stream' });

    await expect(apiNamedFileClient('/things/export', EXPORT_REQUEST)).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });
});
