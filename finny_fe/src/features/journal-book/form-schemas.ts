import { z } from 'zod';

import type { IMisaExportInput } from '@finny/shared';

/**
 * The dialog "Xuất sang MISA" (UC 4.7 bước 11): the period, and "Chỉ bút toán chưa có trong lượt
 * xuất nào" (FIN-02 QT-89 j, unticked at first). Its values are what the check and the export take.
 */
export const misaExportFormSchema = z.object({
  periodId: z.string().min(1, 'misa.periodRequired'),
  onlyNew: z.boolean(),
}) satisfies z.ZodType<IMisaExportInput>;

export type TMisaExportFormValues = z.infer<typeof misaExportFormSchema>;
