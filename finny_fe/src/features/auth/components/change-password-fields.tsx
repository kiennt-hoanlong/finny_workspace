import { LOGIN_PASSWORD_MAX_LENGTH, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatClockTime } from '@/lib';
import { Callout } from '@mindra-ui';

import { getChangePasswordErrorText } from '../format';
import { ChangePasswordField } from './change-password-field';

import type { TPasswordField } from '../schemas';
import type { TChangePasswordForm } from '../use-change-password-form';

const PASSWORD_LIMITS = { min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH };

const LABEL_KEYS = {
  currentPassword: 'auth.changePassword.currentPassword',
  newPassword: 'auth.changePassword.newPassword',
  confirmPassword: 'auth.changePassword.confirmPassword',
} as const satisfies Record<TPasswordField, string>;

const ChangePasswordError = ({ error, attemptedAt }: { error: unknown; attemptedAt: number }) => {
  const { t, i18n } = useTranslation('common');
  const { key, lockedUntil, failedAttempts, code } = getChangePasswordErrorText(error, attemptedAt);
  const time = lockedUntil ? formatClockTime(lockedUntil, i18n.language) : undefined;
  return <Callout title={t(key, { time, attempts: failedAttempts, code })} tone="destructive" />;
};

/**
 * The three boxes of a change of password, for a `FieldGroup`. A sentence about one box is under
 * it; any other failure of the server is above them.
 */
export const ChangePasswordFields = ({ form }: { form: TChangePasswordForm }) => {
  const { t } = useTranslation('common');
  const { register, errors, failure, attemptedAt } = form;

  const getErrorText = (field: TPasswordField): string | undefined => {
    const message = errors[field]?.message;
    return message ? t(message, { ...PASSWORD_LIMITS, field: t(LABEL_KEYS[field]) }) : undefined;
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

  return (
    <>
      {failure ? <ChangePasswordError attemptedAt={attemptedAt} error={failure} /> : null}
      <ChangePasswordField autoComplete="current-password" {...getFieldProps('currentPassword')} />
      <ChangePasswordField
        autoComplete="new-password"
        hint={t('auth.changePassword.newPasswordHint', PASSWORD_LIMITS)}
        {...getFieldProps('newPassword')}
      />
      <ChangePasswordField autoComplete="new-password" {...getFieldProps('confirmPassword')} />
    </>
  );
};
