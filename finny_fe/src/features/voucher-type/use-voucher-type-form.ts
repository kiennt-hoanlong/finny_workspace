import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { voucherTypeFormSchema } from './schemas';
import { getVoucherTypeErrorField } from './voucher-type-error-text';
import { toVoucherTypeFormValues } from './voucher-type-view';

import type { IVoucherType, IVoucherTypeInput } from '@finny/shared';

import type { IVoucherTypeFormValues } from './schemas';

/** The form of Bảng 4.10a, checked before anything is sent. */
export const useVoucherTypeForm = (type: IVoucherType | null) =>
  useForm<IVoucherTypeFormValues, unknown, IVoucherTypeInput>({
    resolver: zodResolver(voucherTypeFormSchema),
    defaultValues: toVoucherTypeFormValues(type),
  });

export type TVoucherTypeForm = ReturnType<typeof useVoucherTypeForm>;

/**
 * The sentence under a field: its own check, or the refusal of "Lưu" that belongs to it
 * (`serverError`, already in words).
 */
export const useVoucherTypeFieldError = (
  form: TVoucherTypeForm,
  saveError: unknown,
  saveErrorText: string | null,
  sentValues: IVoucherTypeFormValues | null,
) => {
  const { t } = useTranslation('voucherType');
  const { errors } = form.formState;
  const values = form.watch();
  const name = values.name.trim();
  const serverField = getVoucherTypeErrorField(saveError);
  return (field: keyof IVoucherTypeFormValues): string | undefined => {
    const message = errors[field]?.message;
    if (message) return t(message, { name, text: values.patternUnread });
    // The refusal is about what was sent: once the field is typed again it no longer holds.
    const isUnchanged = sentValues !== null && sentValues[field] === values[field];
    return serverField === field && isUnchanged && saveErrorText ? saveErrorText : undefined;
  };
};

export type TVoucherTypeFieldError = ReturnType<typeof useVoucherTypeFieldError>;
