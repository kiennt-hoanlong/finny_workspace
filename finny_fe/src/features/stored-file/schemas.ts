import { z } from 'zod';

import type { IStoredFileRef, IUploadedStoredFile } from '@finny/shared';

export const storedFileSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  sizeBytes: z.number(),
}) satisfies z.ZodType<IStoredFileRef>;

/** The answer of every upload route (FIN-13 model: `POST <module>/attachments/upload`). */
export const uploadedFileSchema = z.object({
  storedFileId: z.string(),
  fileName: z.string(),
  byteSize: z.number(),
  duplicateOf: z.object({ storedFileId: z.string(), fileName: z.string() }).nullable(),
}) satisfies z.ZodType<IUploadedStoredFile>;
