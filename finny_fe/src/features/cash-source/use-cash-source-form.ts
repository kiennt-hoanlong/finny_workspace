import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { getFieldErrors } from '@/lib';

import { cashSourceFormSchema } from './schemas';
import { useCashSourceFieldErrorText } from './use-cash-source-error-text';

import type { ICashSourceFormValues } from './schemas';

/** The form of "Thêm" and "Sửa", checked by the rules the browser knows before anything is sent. */
export const useCashSourceForm = (defaultValues: ICashSourceFormValues) =>
  useForm<ICashSourceFormValues>({
    resolver: zodResolver(cashSourceFormSchema),
    defaultValues,
  });

/**
 * The sentence under a field: its own check first, then the refusal of the backend for that
 * field (all wrong fields come at once, FIN-01 mục 6 dòng 8). `t` reads the keys of the checks.
 */
export const useCashSourceFieldErrors = (
  errors: Partial<Record<keyof ICashSourceFormValues, { message?: string }>>,
  refusal: unknown,
  t: (key: string) => string,
) => {
  const fieldText = useCashSourceFieldErrorText();
  const refused = getFieldErrors(refusal);
  return (name: keyof ICashSourceFormValues): string | undefined => {
    const message = errors[name]?.message;
    if (message) return t(message);
    const fieldError = refused.find(({ field }) => field === name);
    return fieldError ? fieldText(fieldError) : undefined;
  };
};
