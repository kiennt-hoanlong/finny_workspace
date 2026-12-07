import { AUTH_ENDPOINTS } from '@/features/auth/config';
import { tokenPairSchema } from '@/features/auth/schemas';
import { readResponse } from '@/lib/http';

import { requestBackend } from './backend-request';

import type { ITokenPair } from '@/features/auth/types';

/**
 * Refresh used by `POST /api/auth/refresh`. The backend rotates the
 * refresh token, so the returned pair must replace both cookies. `null` = rejected or unreachable.
 */
export const refreshTokens = async (
  refreshToken: string,
  clientIp: string | undefined,
): Promise<ITokenPair | null> => {
  try {
    const response = await requestBackend(AUTH_ENDPOINTS.refresh, {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
      clientIp,
    });
    const parsed = tokenPairSchema.safeParse(await readResponse<unknown>(response));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};
