import { LOGIN_PASSWORD_MAX_LENGTH, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { formatClockTime, useUnsavedChanges } from '@/lib';
import { Button, buttonVariants, Callout, FieldGroup } from '@mindra-ui';

import { PROFILE_PATH } from '../config';
import { getChangePasswordErrorText } from '../format';
import { useChangePasswordMutation, useSessionQuery } from '../hooks';
import { changePasswordFormSchema, PASSWORD_FIELDS, PASSWORD_MISSING_KEY } from '../schemas';
import { ChangePasswordField } from './change-password-field';

import type { TChangePasswordFormInput, TPasswordField } from '../schemas';

const PASSWORD_LIMITS = { min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH };

const LABEL_KEYS = {
  currentPassword: 'auth.changePassword.currentPassword',
  newPassword: 'auth.changePassword.newPassword',
  confirmPassword: 'auth.changePassword.confirmPassword',
} as const satisfies Record<TPasswordField, string>;

const ChangePasswordError = ({ error, attemptedAt }: { error: unknown; attemptedAt: number }) => {
  const { t, i18n } = useTranslation('common');
  const { key, lockedUntil, failedAttempts } = getChangePasswordErrorText(error, attemptedAt);
  const time = lockedUntil ? formatClockTime(lockedUntil, i18n.language) : undefined;
  return (
    <Callout
      title={t(key, { ...PASSWORD_LIMITS, time, attempts: failedAttempts })}
      tone="destructive"
    />
  );
};

/**
 * FIN-01 UC 4.2, the change-password flow (Figma 146:909). Everything but the current password
 * is judged here first; the server has the last word, and on success every session has ended.
 */
export const ChangePasswordForm = () => {
  const { t } = useTranslation('common');
  const { data: user } = useSessionQuery();
  const { submit, isPending, error, attemptedAt } = useChangePasswordMutation();
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<TChangePasswordFormInput>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  useUnsavedChanges(isDirty);
  const isTemporary = user?.mustChangePassword === true;

  // Every empty field is marked, but the message names only the first one (2e).
  const firstMissing = PASSWORD_FIELDS.find(
    (field) => errors[field]?.message === PASSWORD_MISSING_KEY,
  );
  const getErrorText = (field: TPasswordField): string | undefined => {
    const message = errors[field]?.message;
    if (!message || (message === PASSWORD_MISSING_KEY && field !== firstMissing)) return undefined;
    return t(message, { ...PASSWORD_LIMITS, field: t(LABEL_KEYS[field]) });
  };
  const getFieldProps = (field: TPasswordField) => ({
    id: `change-password-${field}`,
    // The current password is checked as typed at login; a new one follows the policy (QT-03 a).
    maxLength: field === 'currentPassword' ? LOGIN_PASSWORD_MAX_LENGTH : PASSWORD_MAX_LENGTH,
    label: t(LABEL_KEYS[field]),
    isInvalid: Boolean(errors[field]),
    errorText: getErrorText(field),
    ...register(field),
  });

  const handleChange = ({ currentPassword, newPassword }: TChangePasswordFormInput): void =>
    submit({ currentPassword, newPassword });

  return (
    <form noValidate onSubmit={handleSubmit(handleChange)}>
      <FieldGroup>
        {isTemporary ? (
          <Callout title={t('auth.changePassword.temporaryNotice')} tone="warning" />
        ) : null}
        {error ? <ChangePasswordError attemptedAt={attemptedAt} error={error} /> : null}
        <ChangePasswordField
          autoComplete="current-password"
          {...getFieldProps('currentPassword')}
        />
        <ChangePasswordField
          autoComplete="new-password"
          hint={t('auth.changePassword.newPasswordHint', PASSWORD_LIMITS)}
          {...getFieldProps('newPassword')}
        />
        <ChangePasswordField autoComplete="new-password" {...getFieldProps('confirmPassword')} />
        <Button disabled={isPending} size="lg" type="submit">
          {isPending ? t('auth.changePassword.submitting') : t('auth.changePassword.submit')}
        </Button>
        {isTemporary ? null : (
          <Link className={buttonVariants({ size: 'lg', variant: 'ghost' })} to={PROFILE_PATH}>
            {t('auth.changePassword.backToProfile')}
          </Link>
        )}
      </FieldGroup>
    </form>
  );
};
