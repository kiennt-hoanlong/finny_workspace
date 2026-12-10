import { apiClient, emptyResponseSchema, PROFILE_ENDPOINTS } from '@/lib';

import { myProfileSchema } from './schemas';

import type { IMyProfile, IUpdateMyProfileInput } from '@finny/shared';

export const getMyProfile = async (): Promise<IMyProfile> =>
  apiClient(PROFILE_ENDPOINTS.profile, myProfileSchema);

export const updateMyProfile = async (input: IUpdateMyProfileInput): Promise<IMyProfile> =>
  apiClient(PROFILE_ENDPOINTS.profile, myProfileSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

/** Ends another session of the user; the one in use ends by logging out. */
export const endMySession = async (sessionId: string): Promise<void> =>
  apiClient(`${PROFILE_ENDPOINTS.sessions}/${encodeURIComponent(sessionId)}`, emptyResponseSchema, {
    method: 'DELETE',
  });
