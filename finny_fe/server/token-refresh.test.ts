// @vitest-environment node
import { http, HttpResponse } from 'msw';

import { server } from '@/test-utils/msw';

import { refreshTokens } from './token-refresh';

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
    await expect(refreshTokens('r-1')).resolves.toEqual({
      accessToken: 'new-a',
      refreshToken: 'new-r',
    });
  });

  it('returns null for a rejected refresh token', async () => {
    server.use(http.post(REFRESH_URL, () => HttpResponse.json({}, { status: 401 })));
    await expect(refreshTokens('revoked')).resolves.toBeNull();
  });

  it('returns null for an unexpected response shape', async () => {
    server.use(http.post(REFRESH_URL, () => HttpResponse.json({ success: true, data: {} })));
    await expect(refreshTokens('r-1')).resolves.toBeNull();
  });

  it('returns null when the backend is unreachable', async () => {
    server.use(http.post(REFRESH_URL, () => HttpResponse.error()));
    await expect(refreshTokens('r-1')).resolves.toBeNull();
  });
});
