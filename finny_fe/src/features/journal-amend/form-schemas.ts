import {
  JOURNAL_AMEND_REASON_MAX_LENGTH,
  JOURNAL_ATTACHMENT_REASON_MAX_LENGTH,
  JOURNAL_CANCEL_REASON_MAX_LENGTH,
  JOURNAL_REVERSAL_BASIS_MAX_LENGTH,
} from '@finny/shared';
import { z } from 'zod';

import { dayTextSchema } from '@/lib';

/**
 * "Hủy bút toán" (UC 4.5, QT-28): the reason is kept with the entry. Figma 1475:218634 words the
 * empty one. Messages are i18n keys.
 */
export const cancelEntrySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, { error: 'journalAmend:cancel.reasonRequired', abort: true })
    .max(JOURNAL_CANCEL_REASON_MAX_LENGTH, { error: 'journalAmend:reasonTooLong' }),
});

export type TCancelEntryValues = z.input<typeof cancelEntrySchema>;

/**
 * "Đảo bút toán" (UC 4.5, QT-21): the posting date and the basis of the regulation. The files of
 * the basis and the document number, asked only when no numbering rule is in force (M-19), are
 * checked as the page sends. Messages are i18n keys.
 */
export const reverseEntrySchema = z.object({
  postingDate: dayTextSchema.min(1, { error: 'journalAmend:reverse.postingDateRequired' }),
  reversalBasis: z
    .string()
    .trim()
    .min(1, { error: 'journalAmend:reverse.basisRequired', abort: true })
    .max(JOURNAL_REVERSAL_BASIS_MAX_LENGTH, { error: 'journalAmend:reasonTooLong' }),
  documentNumber: z.string().trim(),
});

export type TReverseEntryValues = z.input<typeof reverseEntrySchema>;

/**
 * "Lý do sửa *" of "Sửa bút toán" (UC 4.5 bước 3, 3a): kept with the revision (QT-29). It sits
 * outside the form of the entry, which UF-1 owns. Messages are i18n keys.
 */
export const amendReasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, { error: 'journalAmend:amend.reasonRequired', abort: true })
    .max(JOURNAL_AMEND_REASON_MAX_LENGTH, { error: 'journalAmend:reasonTooLong' }),
});

export type TAmendReasonValues = z.input<typeof amendReasonSchema>;

/**
 * "Đính kèm tệp" of a posted entry (UC 4.5, QT-11): the files are chosen outside the form, the
 * reason is kept with them. A temporary dialog until the design draws one. Messages are i18n keys.
 */
export const attachFilesSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, { error: 'journalAmend:attach.reasonRequired', abort: true })
    .max(JOURNAL_ATTACHMENT_REASON_MAX_LENGTH, { error: 'journalAmend:reasonTooLong' }),
});

export type TAttachFilesValues = z.input<typeof attachFilesSchema>;
