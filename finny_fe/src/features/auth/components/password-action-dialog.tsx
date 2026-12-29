import { LOGIN_PASSWORD_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { formatClockTime, isSaveLost } from '@/lib';
import {
  Button,
  Callout,
  cn,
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
import styles from './password-action-dialog.module.css';
import { PasswordInput } from './password-input';

import type { ReactNode, SyntheticEvent } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

import type { TButtonVariant } from '@mindra-ui';

import type { TConfirmPasswordInput } from '../schemas';
import type { IConfirmPasswordDialogProps } from '../types';

const PASSWORD_ID = 'own-password';
const HINT_ID = 'own-password-hint';

/** Why a sensitive action was refused: the password, a lock of the caller, or a failure. */
export const PasswordConfirmationError = ({
  error,
  attemptedAt,
  isForm = false,
}: {
  error: unknown;
  attemptedAt: number;
  /** Under a "Lưu": a lost connection says that nothing was saved (MSG-CHUNG-34). */
  isForm?: boolean;
}) => {
  const { t, i18n } = useTranslation('common');
  const { key, lockedUntil, failedAttempts } = getPasswordConfirmationErrorText(error, attemptedAt);
  const time = lockedUntil ? formatClockTime(lockedUntil, i18n.language) : undefined;
  return (
    <Callout
      className={styles.wrap}
      tone="destructive"
      title={t(isForm && isSaveLost(error) ? 'error.notSaved' : key, {
        time,
        attempts: failedAttempts,
      })}
    />
  );
};

interface IOwnPasswordFieldProps {
  registration: UseFormRegisterReturn;
  /** What the password is asked for, e.g. "Gán vai trò Quản trị". */
  deed: string;
}

/** The current password, under it the deed it is asked for (FIN-01 UC 4.2, 2f). */
export const OwnPasswordField = ({ registration, deed }: IOwnPasswordFieldProps) => {
  const { t } = useTranslation('common');
  return (
    <Field>
      <FieldLabel className={styles.required} htmlFor={PASSWORD_ID}>
        {t('auth.confirmPassword.password')}
      </FieldLabel>
      <PasswordInput
        aria-describedby={HINT_ID}
        aria-required="true"
        autoComplete="current-password"
        fieldName={t('auth.confirmPassword.password')}
        id={PASSWORD_ID}
        maxLength={LOGIN_PASSWORD_MAX_LENGTH}
        {...registration}
      />
      <p className={cn(styles.hint, 'mindra-text-xs-regular')} id={HINT_ID}>
        {t('auth.confirmPassword.deed', { deed })}
      </p>
    </Field>
  );
};

interface IPasswordActionDialogProps extends IConfirmPasswordDialogProps {
  title: string;
  description: string;
  /** Names the action in the line under the password, when `title` does not say enough. */
  deed?: string;
  /** The name of the button when no password is asked, e.g. "Gỡ". */
  submitLabel?: string;
  submitVariant?: TButtonVariant;
  /** Shown in place of the usual error text, when the dialog has its own words for `error`. */
  refusal?: ReactNode;
  /** What the action will do, between the question and the password. */
  children?: ReactNode;
  /** `false` when this time the action needs no password: the dialog only asks. */
  hasPassword?: boolean;
  /** `false` hides `error`: the dialog has no words for it. */
  shouldShowError?: boolean;
}

type TPasswordActionFormProps = Omit<IPasswordActionDialogProps, 'isOpen'>;

/** Lives only while the dialog is open, and the password with it. */
const PasswordActionForm = ({
  title,
  description,
  deed = title,
  submitLabel,
  submitVariant,
  refusal,
  children,
  hasPassword = true,
  shouldShowError = true,
  error,
  isPending,
  attemptedAt,
  onCancel,
  onConfirm,
}: TPasswordActionFormProps) => {
  const { t } = useTranslation('common');
  const { register, handleSubmit, control } = useForm<TConfirmPasswordInput>({
    resolver: zodResolver(confirmPasswordSchema),
    defaultValues: { password: '' },
  });
  const password = useWatch({ control, name: 'password' });
  const hasRefusal = refusal !== undefined && refusal !== null;
  const isMissingPassword = hasPassword && password === '';
  const confirmLabel = t('auth.confirmPassword.submit');
  const submit = hasPassword
    ? handleSubmit((values) => onConfirm(values.password))
    : (event: SyntheticEvent) => {
        event.preventDefault();
        onConfirm('');
      };

  return (
    <form noValidate className={styles.form} onSubmit={submit}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className={styles.wrap}>{description}</DialogDescription>
      </DialogHeader>
      {children}
      {refusal}
      {error && shouldShowError && !hasRefusal ? (
        <PasswordConfirmationError attemptedAt={attemptedAt} error={error} />
      ) : null}
      {hasPassword ? <OwnPasswordField deed={deed} registration={register('password')} /> : null}
      <DialogFooter className={styles.footer}>
        <Button onClick={onCancel} type="button" variant="outline">
          {hasPassword ? t('auth.confirmPassword.close') : t('auth.confirmPassword.cancel')}
        </Button>
        <Button
          disabled={isPending || isMissingPassword || hasRefusal}
          type="submit"
          variant={submitVariant}
        >
          {hasPassword ? confirmLabel : (submitLabel ?? confirmLabel)}
        </Button>
      </DialogFooter>
    </form>
  );
};

/**
 * A sensitive action with its own words (FIN-01 QT-03b; Figma 739:87689, 736:331139, 739:89266,
 * 739:104369, 739:107551): what will happen, then the user's own password with "Đóng" and
 * "Xác nhận", which the spec names for every such dialog (UC 4.2, 2f). Takes the `dialog` of
 * `usePasswordConfirmation`.
 */
export const PasswordActionDialog = ({ isOpen, ...form }: IPasswordActionDialogProps) => (
  <Dialog onOpenChange={form.onCancel} open={isOpen}>
    <PasswordActionForm {...form} />
  </Dialog>
);
