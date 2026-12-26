import { LOGIN_PASSWORD_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { formatClockTime } from '@/lib';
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
  LimitedInput,
} from '@mindra-ui';

import { getPasswordConfirmationErrorText } from '../format';
import { confirmPasswordSchema } from '../schemas';
import styles from './password-action-dialog.module.css';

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
}: {
  error: unknown;
  attemptedAt: number;
}) => {
  const { t, i18n } = useTranslation('common');
  const { key, lockedUntil, failedAttempts } = getPasswordConfirmationErrorText(error, attemptedAt);
  const time = lockedUntil ? formatClockTime(lockedUntil, i18n.language) : undefined;
  return (
    <Callout
      className={styles.wrap}
      title={t(key, { time, attempts: failedAttempts })}
      tone="destructive"
    />
  );
};

/** "Mật khẩu của bạn" with its hint, as every sensitive action asks for it (QT-03b). */
export const OwnPasswordField = ({ registration }: { registration: UseFormRegisterReturn }) => {
  const { t } = useTranslation('common');
  return (
    <Field>
      <FieldLabel className={styles.required} htmlFor={PASSWORD_ID}>
        {t('auth.confirmPassword.ownPassword')}
      </FieldLabel>
      <LimitedInput
        aria-describedby={HINT_ID}
        aria-required="true"
        autoComplete="current-password"
        id={PASSWORD_ID}
        maxLength={LOGIN_PASSWORD_MAX_LENGTH}
        type="password"
        cutNote={t('input.cut', {
          field: t('auth.confirmPassword.ownPassword'),
          max: LOGIN_PASSWORD_MAX_LENGTH,
        })}
        {...registration}
      />
      <p className={cn(styles.hint, 'mindra-text-xs-regular')} id={HINT_ID}>
        {t('auth.confirmPassword.hint')}
      </p>
    </Field>
  );
};

interface IPasswordActionDialogProps extends IConfirmPasswordDialogProps {
  title: string;
  description: string;
  /** The button is named after the action, e.g. "Mở khóa". */
  submitLabel: string;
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
      {hasPassword ? <OwnPasswordField registration={register('password')} /> : null}
      <DialogFooter className={styles.footer}>
        <Button onClick={onCancel} type="button" variant="outline">
          {t('auth.confirmPassword.cancel')}
        </Button>
        <Button
          disabled={isPending || isMissingPassword || hasRefusal}
          type="submit"
          variant={submitVariant}
        >
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
};

/**
 * A sensitive action with its own words (FIN-01 QT-03b; Figma 739:87689, 736:331139, 739:89266,
 * 739:104369, 739:107551): what will happen, the user's own password, and a button named after
 * the action. Takes the `dialog` of `usePasswordConfirmation`.
 */
export const PasswordActionDialog = ({ isOpen, ...form }: IPasswordActionDialogProps) => (
  <Dialog onOpenChange={form.onCancel} open={isOpen}>
    <PasswordActionForm {...form} />
  </Dialog>
);
