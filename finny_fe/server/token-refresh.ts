import { AUTH_ENDPOINTS } from '@/lib/endpoints';
import { readResponse } from '@/lib/http';

import { requestBackend } from './backend-request';
import { tokenPairSchema } from './backend-schemas';

import type { ITokenPair } from '@finny/shared';

import type { IRequestOrigin } from './backend-request';

/**
 * Refresh used by `POST /api/auth/refresh`. The backend rotates the
 * refresh token, so the returned pair must replace both cookies. `null` = rejected or unreachable.
 */
export const refreshTokens = async (
  refreshToken: string,
  origin: IRequestOrigin,
): Promise<ITokenPair | null> => {
  try {
    const response = await requestBackend(AUTH_ENDPOINTS.refresh, {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
      ...origin,
    });
    const parsed = tokenPairSchema.safeParse(await readResponse(response));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};
