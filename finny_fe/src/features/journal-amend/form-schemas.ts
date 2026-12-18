import { JOURNAL_REASON_MAX_LENGTH } from '@finny/shared';
import { z } from 'zod';

/**
 * "Hủy bút toán" (UC 4.5, QT-28): the reason is kept with the entry. Figma 1475:218634 words the
 * empty one. Messages are i18n keys.
 */
export const cancelEntrySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, { error: 'journalAmend:cancel.reasonRequired', abort: true })
    .max(JOURNAL_REASON_MAX_LENGTH, { error: 'journalAmend:reasonTooLong' }),
});

export type TCancelEntryValues = z.input<typeof cancelEntrySchema>;
