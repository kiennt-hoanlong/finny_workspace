// @vitest-environment node
import { EApiErrorCode } from '@finny/shared';
import { delay, http, HttpResponse } from 'msw';

import { server } from '@/test-utils/msw';

import { ERefreshOutcome, refreshTokens } from './token-refresh';

vi.mock('./logger', () => ({ logger: { error: vi.fn() } }));

const ORIGIN = { clientIp: '203.0.113.10', userAgent: 'Test Browser', requestId: 'req-1' };
const REFRESH_URL = `${process.env.API_URL}/auth/refresh`;

describe('refreshTokens', () => {
  it('sends the refresh token in the body and returns the rotated pair', async () => {
    server.use(
      http.post(REFRESH_URL, async ({ request }) => {
        const body = (await request.json()) as { refreshToken?: string };
        return body.refreshToken === 'r-1'
          ? HttpResponse.json({
              success: true,
              data: { accessToken: 'new-a', refreshToken: 'new-r' },
            })
          : HttpResponse.json({}, { status: 401 });
      }),
    );
    await expect(refreshTokens('r-1', ORIGIN)).resolves.toEqual({
      outcome: ERefreshOutcome.Rotated,
      tokens: { accessToken: 'new-a', refreshToken: 'new-r' },
    });
  });

  it("sends the browser's address and the request id, so the backend rate-limits and logs by them", async () => {
    let seen: { forwardedFor: string | null; requestId: string | null } | null = null;
    server.use(
      http.post(REFRESH_URL, ({ request }) => {
        seen = {
          forwardedFor: request.headers.get('x-forwarded-for'),
          requestId: request.headers.get('x-request-id'),
        };
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    await refreshTokens('r-1', ORIGIN);
    expect(seen).toEqual({ forwardedFor: ORIGIN.clientIp, requestId: ORIGIN.requestId });
  });

  it('keeps the code of the backend when it refuses the refresh token', async () => {
    const refusal = { code: EApiErrorCode.SessionEndedByRoleChange };
    server.use(http.post(REFRESH_URL, () => HttpResponse.json(refusal, { status: 401 })));

    await expect(refreshTokens('revoked', ORIGIN)).resolves.toEqual({
      outcome: ERefreshOutcome.Refused,
      code: EApiErrorCode.SessionEndedByRoleChange,
    });
  });

  // None of these says that the session is over (R05).
  it.each([
    ['fails', () => HttpResponse.json({}, { status: 503 }), 503],
    ['asks to wait', () => HttpResponse.json({}, { status: 429 }), 429],
    ['is unreachable', () => HttpResponse.error(), 502],
    [
      'does not answer in time',
      async () => {
        await delay('infinite');
        return HttpResponse.json({});
      },
      504,
    ],
    ['answers an unexpected shape', () => HttpResponse.json({ success: true, data: {} }), 502],
  ])('cannot tell when the backend %s', async (_what, answer, status) => {
    server.use(http.post(REFRESH_URL, answer));

    const refresh = await refreshTokens('r-1', ORIGIN);

    if (refresh.outcome !== ERefreshOutcome.Unknown) throw new Error('It was taken as an answer');
    expect(refresh.response.status).toBe(status);
  });
});
