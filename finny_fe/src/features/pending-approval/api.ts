import { apiClient, PROFILE_ENDPOINTS } from '@/lib';

import { approverStatusSchema } from './schemas';

import type { IApproverStatus } from '@finny/shared';

/** FIN-01 UC 4.2: whether the user may be asked to decide requests, as the backend reads it now. */
export const getApproverStatus = async (signal?: AbortSignal): Promise<IApproverStatus> =>
  apiClient(PROFILE_ENDPOINTS.approverStatus, approverStatusSchema, { signal });
