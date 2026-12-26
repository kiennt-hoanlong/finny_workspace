import { EApiErrorCode } from '@finny/shared';

import { isApiError } from '@/lib/api-error';
import { AUTH_ENDPOINTS } from '@/lib/endpoints';
import { readResponse } from '@/lib/http';

import { relayResponse, requestBackend } from './backend-request';
import { tokenPairSchema } from './backend-schemas';
import { composeErrorBody } from './request-context';

import type { ITokenPair } from '@finny/shared';

import type { IRequestOrigin } from './backend-request';

const UNAUTHORIZED = 401;
const BAD_GATEWAY = 502;

export const ERefreshOutcome = {
  Rotated: 'ROTATED',
  /** The backend refuses the token: the session is over. */
  Refused: 'REFUSED',
  /** No answer about the session: it may well be live. */
  Unknown: 'UNKNOWN',
} as const;

export type TRefreshResult =
  | { outcome: typeof ERefreshOutcome.Rotated; tokens: ITokenPair }
  | {
      outcome: typeof ERefreshOutcome.Refused;
      /** The backend's own: it says when a change of roles ended the session. */
      code: EApiErrorCode;
    }
  | {
      outcome: typeof ERefreshOutcome.Unknown;
      /** What to answer the browser, in the place of a 401. */
      response: Response;
    };

/**
 * Refresh used by `/api/auth/*`. The backend rotates the refresh token, so the returned pair must
 * replace both cookies. Only a refusal ends the session: drop the cookies for that alone, never for
 * a backend that failed, asked to wait or did not answer.
 */
export const refreshTokens = async (
  refreshToken: string,
  origin: IRequestOrigin,
): Promise<TRefreshResult> => {
  const upstream = await requestBackend(AUTH_ENDPOINTS.refresh, {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
    ...origin,
  });
  if (upstream.status === UNAUTHORIZED) {
    const error: unknown = await readResponse(upstream).catch((refusal: unknown) => refusal);
    // The status is the answer: a body cut off on the way does not change it.
    const code = isApiError(error) ? error.code : EApiErrorCode.InvalidRefreshToken;
    return { outcome: ERefreshOutcome.Refused, code };
  }
  if (!upstream.ok) return { outcome: ERefreshOutcome.Unknown, response: relayResponse(upstream) };

  const body = await readResponse(upstream).catch(() => null);
  const parsed = tokenPairSchema.safeParse(body);
  if (parsed.success) return { outcome: ERefreshOutcome.Rotated, tokens: parsed.data };
  return {
    outcome: ERefreshOutcome.Unknown,
    response: Response.json(
      composeErrorBody({
        statusCode: BAD_GATEWAY,
        message: 'Bad gateway',
        path: AUTH_ENDPOINTS.refresh,
        requestId: origin.requestId,
      }),
      { status: BAD_GATEWAY },
    ),
  };
};
