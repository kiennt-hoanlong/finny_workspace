import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { getFieldErrors } from '@/lib';

import { cashSourceFormSchema, cashSourceNameFormSchema } from './schemas';
import { useCashSourceFieldErrorText } from './use-cash-source-error-text';

import type { UseFormReturn } from 'react-hook-form';

import type { ICashSourceFormValues } from './schemas';

/** The form of "Thêm" and "Sửa", checked by the rules the browser knows before anything is sent. */
export const useCashSourceForm = (
  defaultValues: ICashSourceFormValues,
  isOnlyNameEditable = false,
) =>
  useForm<ICashSourceFormValues>({
    resolver: zodResolver(isOnlyNameEditable ? cashSourceNameFormSchema : cashSourceFormSchema),
    defaultValues,
  });

/** The other fields a refusal of a field is about: 3c, 3e by the kind; 3b, 3i by kind and currency. */
const REFUSED_WITH: Partial<
  Record<keyof ICashSourceFormValues, readonly (keyof ICashSourceFormValues)[]>
> = {
  bankId: ['kind'],
  accountNumber: ['kind'],
  maxCashBalance: ['kind'],
  accountId: ['kind', 'currencyCode'],
};

/**
 * The sentence under a field: its own check first, then the refusal of the backend for that
 * field (all wrong fields come at once, FIN-01 mục 6 dòng 8). A refusal is about what was sent: it
 * goes once a value it is about is no longer the one of `sentValues`. `t` reads the keys of the checks.
 */
export const useCashSourceFieldErrors = (
  form: UseFormReturn<ICashSourceFormValues>,
  refusal: unknown,
  sentValues: ICashSourceFormValues | null,
  t: (key: string) => string,
) => {
  const fieldText = useCashSourceFieldErrorText();
  const refused = getFieldErrors(refusal);
  const { errors } = form.formState;
  const values = form.watch();
  const isAsSent = (name: keyof ICashSourceFormValues): boolean =>
    [name, ...(REFUSED_WITH[name] ?? [])].every((field) => sentValues?.[field] === values[field]);
  return (name: keyof ICashSourceFormValues): string | undefined => {
    const message = errors[name]?.message;
    if (message) return t(message);
    const fieldError = refused.find(({ field }) => field === name);
    return fieldError && isAsSent(name) ? fieldText(fieldError) : undefined;
  };
};
