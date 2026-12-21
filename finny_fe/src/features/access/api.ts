import { z } from 'zod';

import { apiClient } from '@/lib';

import type { IScreenCheckInput } from '@finny/shared';

/**
 * FIN-01 NFR 11: `null` when the user may open the page. A refusal is `403 PERMISSION_DENIED`, and
 * the server logs it as a rejected access.
 */
const approvalAccessSchema = z.object({ isVisible: z.boolean() });

/**
 * FIN-21 UC 4.9 bước 4: whether "Xác nhận của Tổng giám đốc" shows, for a CEO of any company or
 * someone who sent a request. Not tied to the working company.
 */
export const getApprovalAccess = async (signal?: AbortSignal): Promise<{ isVisible: boolean }> =>
  apiClient('/approvals/access', approvalAccessSchema, { signal });

export const checkScreenAccess = (input: IScreenCheckInput): Promise<null> =>
  apiClient('/access/screen-checks', z.null(), {
    method: 'POST',
    body: JSON.stringify(input),
  });
