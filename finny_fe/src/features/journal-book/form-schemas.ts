import { z } from 'zod';

import { dayBoxSchema } from '@/lib';
import { readIsoDate } from '@mindra-ui';

import type { IMisaExportInput } from '@finny/shared';

// The messages are keys of the `journalBook` namespace.

/**
 * "Từ ngày" and "Đến ngày" of a book (UC 4.7, 1c). The same day twice is a range; a text that is no
 * real day is refused under its own box, and a range that runs backwards under "Đến ngày".
 */
export const bookDaysSchema = z
  .object({
    from: dayBoxSchema,
    to: dayBoxSchema,
  })
  .superRefine(({ from, to }, context) => {
    if (from === null)
      context.addIssue({ code: 'custom', path: ['from'], message: 'days.required' });
    if (to === null) context.addIssue({ code: 'custom', path: ['to'], message: 'days.required' });
    const [firstDay, lastDay] = [readIsoDate(from), readIsoDate(to)];
    if (firstDay !== null && lastDay !== null && firstDay > lastDay) {
      context.addIssue({ code: 'custom', path: ['to'], message: 'days.order' });
    }
  });

export type TBookDaysInput = z.infer<typeof bookDaysSchema>;

/**
 * The dialog "Xuất sang MISA" (UC 4.7 bước 11): the period, and "Chỉ xuất bút toán chưa từng xuất
 * sang MISA" (FIN-02 QT-89, unticked at first). Its values are what the check and the export take.
 */
export const misaExportFormSchema = z.object({
  periodId: z.string().min(1, 'misa.periodRequired'),
  onlyNew: z.boolean(),
}) satisfies z.ZodType<IMisaExportInput>;

export type TMisaExportFormValues = z.infer<typeof misaExportFormSchema>;
