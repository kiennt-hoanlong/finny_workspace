import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { accountCreateFormSchema, accountFormSchema } from './schemas';

import type { UseFormReturn } from 'react-hook-form';

import type { TAccountCreateFormInput, TAccountFormInput, TAccountFormValues } from './schemas';

/** "Thêm tài khoản con": filled from the parent, the balance required. */
export const useAccountCreateForm = (defaultValues: TAccountFormValues) =>
  useForm<TAccountFormValues, unknown, TAccountCreateFormInput>({
    resolver: zodResolver(accountCreateFormSchema),
    defaultValues,
  });

/** "Sửa": filled with the account; the balance is read only, so not asked for. */
export const useAccountEditForm = (defaultValues: TAccountFormValues) =>
  useForm<TAccountFormValues, unknown, TAccountFormInput>({
    resolver: zodResolver(accountFormSchema),
    defaultValues,
  });

/** Either form, as the fields read it. */
export type TAccountFormApi<TOutput = TAccountFormInput> = UseFormReturn<
  TAccountFormValues,
  unknown,
  TOutput
>;
