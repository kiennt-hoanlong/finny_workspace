import { CASH_FLOW_REASON_MAX_LENGTH } from '@finny/shared';
import { z } from 'zod';

import { sumParts } from './format';

/** "Lý do": never required, at most 255 characters (Bảng 4.14 dòng 8). Messages are i18n keys. */
const reasonSchema = z
  .string()
  .trim()
  .max(CASH_FLOW_REASON_MAX_LENGTH, { error: 'cashFlow:form.reasonTooLong' });

/** An indicator id or "Không tính": "Chưa phân loại" is never chosen again (QT-79). */
const choiceSchema = z.string().min(1, { error: 'cashFlow:form.choiceRequired' });

/**
 * The box "Sửa chỉ tiêu lưu chuyển tiền". One part: "Chỉ tiêu mới", whose amount is the whole
 * line. Two or more: "Chia thành nhiều chỉ tiêu", whose amounts must add up to the line (UC 4.14,
 * 4a), told under the table of parts.
 */
export const editIndicatorFormSchema = (lineAmount: number) =>
  z
    .object({
      parts: z
        .array(
          z.object({
            choice: choiceSchema,
            amount: z
              .number()
              .nullable()
              .refine((amount) => amount !== null && amount > 0, {
                error: 'cashFlow:form.amountRequired',
              }),
          }),
        )
        .min(1),
      reason: reasonSchema,
    })
    .refine(({ parts }) => sumParts(parts) === lineAmount, {
      error: 'cashFlow:split.mismatch',
      path: ['parts'],
    });

export type TEditIndicatorFormValues = z.infer<ReturnType<typeof editIndicatorFormSchema>>;

/** The box "Gán chỉ tiêu cho các dòng đã chọn". */
export const bulkAssignFormSchema = z.object({ choice: choiceSchema, reason: reasonSchema });

export type TBulkAssignFormValues = z.infer<typeof bulkAssignFormSchema>;
