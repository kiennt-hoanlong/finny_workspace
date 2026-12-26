import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useBeforeUnload } from 'react-router';

import { useUnsavedChanges } from '@/lib';

import { getPasswordFieldRefusal } from './format';
import { useChangePasswordMutation } from './hooks';
import { changePasswordFormSchema } from './schemas';

import type { TChangePasswordFormInput } from './schemas';

/**
 * The form of FIN-01 UC 4.2, the change-password flow, for `ChangePasswordFields` and the buttons
 * around them. Everything but the current password is judged here first; the server has the last
 * word, and on success every session has ended.
 */
export const useChangePasswordForm = () => {
  const { submit, isPending, error, attemptedAt } = useChangePasswordMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<TChangePasswordFormInput>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  useUnsavedChanges(isDirty);
  useBeforeUnload((event) => {
    if (isDirty) event.preventDefault();
  });

  // Kept with the errors of the form, so that it goes once its box changes, as they do (NFR 8).
  const handleRefusal = (failure: unknown): void => {
    const refusal = getPasswordFieldRefusal(failure);
    if (refusal) setError(refusal.field, { message: refusal.key }, { shouldFocus: true });
  };
  const handleChange = ({ currentPassword, newPassword }: TChangePasswordFormInput): void =>
    submit({ currentPassword, newPassword }, handleRefusal);

  return {
    register,
    errors,
    isDirty,
    isPending,
    /** A failure that is not about one box. */
    failure: getPasswordFieldRefusal(error) ? null : error,
    attemptedAt,
    handleSubmit: handleSubmit(handleChange),
  };
};

export type TChangePasswordForm = ReturnType<typeof useChangePasswordForm>;
