import { AUTH_ENDPOINTS } from '@/features/auth/config';
import { tokenPairSchema } from '@/features/auth/schemas';
import { readResponse, withJsonHeaders } from '@/lib/http';

import { env } from './env';

import type { ITokenPair } from '@/features/auth/types';

/**
 * Refresh used by `POST /api/auth/refresh`. The backend rotates the
 * refresh token, so the returned pair must replace both cookies. `null` = rejected or unreachable.
 */
export const refreshTokens = async (refreshToken: string): Promise<ITokenPair | null> => {
  try {
    const response = await fetch(`${env.API_URL}${AUTH_ENDPOINTS.refresh}`, {
      method: 'POST',
      headers: withJsonHeaders(),
      body: JSON.stringify({ refreshToken }),
    });
    const parsed = tokenPairSchema.safeParse(await readResponse<unknown>(response));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};
