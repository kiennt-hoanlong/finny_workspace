import { DISCREPANCY_NOTE_MAX_LENGTH } from '@finny/shared';
import { z } from 'zod';

/**
 * The "Xử lý chênh lệch" card: both of its buttons need the note (UC 4.13 bước 8, 9; 8a words the
 * error). Messages are i18n keys.
 */
export const resolveFormSchema = z.object({
  note: z
    .string()
    .trim()
    .min(1, { error: 'reconciliation:resolve.noteRequired' })
    .max(DISCREPANCY_NOTE_MAX_LENGTH, { error: 'reconciliation:resolve.noteTooLong' }),
});

export type TResolveFormValues = z.infer<typeof resolveFormSchema>;
