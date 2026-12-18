import { z } from 'zod';

import type { IStoredFileRef } from '@finny/shared';

export const storedFileSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  sizeBytes: z.number(),
}) satisfies z.ZodType<IStoredFileRef>;
