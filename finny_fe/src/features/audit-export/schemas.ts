import { EAuditExportStatus } from '@finny/shared';
import { z } from 'zod';

import type { IAuditExport, IAuditExportCount } from '@finny/shared';

export const auditExportCountSchema = z.object({
  count: z.number().int().nonnegative(),
  upToSeq: z.number().int().positive().nullable(),
}) satisfies z.ZodType<IAuditExportCount>;

export const auditExportSchema = z.object({
  id: z.string(),
  status: z.enum(EAuditExportStatus),
  rowCount: z.number().int().positive().nullable(),
}) satisfies z.ZodType<IAuditExport>;
