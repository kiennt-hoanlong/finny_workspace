import { z } from 'zod';

import type { IApproverStatus } from '@finny/shared';

export const approverStatusSchema = z.object({
  showsPendingApprovals: z.boolean(),
}) satisfies z.ZodType<IApproverStatus>;
