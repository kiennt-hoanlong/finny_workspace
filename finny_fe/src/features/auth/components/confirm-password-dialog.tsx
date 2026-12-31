import { LOGIN_PASSWORD_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { formatClockTime } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldLabel,
} from '@mindra-ui';

import { getPasswordConfirmationErrorText } from '../format';
import { confirmPasswordSchema } from '../schemas';
import styles from './confirm-password-dialog.module.css';
import { PasswordInput } from './password-input';

import type { TConfirmPasswordInput } from '../schemas';
import type { IConfirmPasswordDialogProps } from '../types';

type TConfirmPasswordFormProps = Omit<IConfirmPasswordDialogProps, 'isOpen'>;

const ConfirmPasswordError = ({ error, attemptedAt }: { error: unknown; attemptedAt: number }) => {
  const { t, i18n } = useTranslation('common');
  const { key, lockedUntil, failedAttempts } = getPasswordConfirmationErrorText(error, attemptedAt);
  const time = lockedUntil ? formatClockTime(lockedUntil, i18n.language) : undefined;
  return <Callout title={t(key, { time, attempts: failedAttempts })} tone="destructive" />;
};

/** Lives only while the dialog is open, and the password with it. */
const ConfirmPasswordForm = ({
  title,
  description,
  error,
  isPending,
  attemptedAt,
  onCancel,
  onConfirm,
}: TConfirmPasswordFormProps) => {
  const { t } = useTranslation('common');
  const { register, handleSubmit, control } = useForm<TConfirmPasswordInput>({
    resolver: zodResolver(confirmPasswordSchema),
    defaultValues: { password: '' },
  });
  const password = useWatch({ control, name: 'password' });

  return (
    <form
      noValidate
      className={styles.form}
      onSubmit={handleSubmit((values) => onConfirm(values.password))}
    >
      <DialogHeader>
        <DialogTitle>{title ?? t('auth.confirmPassword.title')}</DialogTitle>
        <DialogDescription>
          {description ?? t('auth.confirmPassword.description')}
        </DialogDescription>
      </DialogHeader>
      {error ? <ConfirmPasswordError attemptedAt={attemptedAt} error={error} /> : null}
      <Field>
        <FieldLabel htmlFor="confirm-password">{t('auth.confirmPassword.password')}</FieldLabel>
        <PasswordInput
          autoComplete="current-password"
          fieldName={t('auth.confirmPassword.password')}
          id="confirm-password"
          maxLength={LOGIN_PASSWORD_MAX_LENGTH}
          {...register('password')}
        />
      </Field>
      <DialogFooter>
        <Button onClick={onCancel} type="button" variant="outline">
          {t('auth.confirmPassword.close')}
        </Button>
        <Button disabled={isPending || password === ''} type="submit">
          {isPending ? t('auth.confirmPassword.submitting') : t('auth.confirmPassword.submit')}
        </Button>
      </DialogFooter>
    </form>
  );
};

/**
 * Asks for the user's own password before a sensitive action (FIN-01 QT-03b). Takes the
 * `dialog` of `usePasswordConfirmation`: `<ConfirmPasswordDialog {...confirmation.dialog} />`.
 */
export const ConfirmPasswordDialog = ({
  isOpen,
  onCancel,
  ...form
}: IConfirmPasswordDialogProps) => (
  <Dialog onOpenChange={onCancel} open={isOpen}>
    <ConfirmPasswordForm onCancel={onCancel} {...form} />
  </Dialog>
);
