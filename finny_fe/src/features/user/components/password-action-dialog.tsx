import { LOGIN_PASSWORD_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { confirmPasswordSchema, getPasswordConfirmationErrorText } from '@/features/auth';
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
  Input,
} from '@mindra-ui';

import styles from './user.module.css';

import type { ReactNode } from 'react';

import type { IConfirmPasswordDialogProps, TConfirmPasswordInput } from '@/features/auth';
import type { TButtonVariant } from '@mindra-ui';

interface IPasswordActionDialogProps extends IConfirmPasswordDialogProps {
  title: string;
  description: string;
  /** The button is named after the action, e.g. "Mở khóa". */
  submitLabel: string;
  submitVariant?: TButtonVariant;
  /** Shown in place of the usual error text, when the dialog has its own words for `error`. */
  refusal?: ReactNode;
}

type TPasswordActionFormProps = Omit<IPasswordActionDialogProps, 'isOpen'>;

const PasswordError = ({ error, attemptedAt }: { error: unknown; attemptedAt: number }) => {
  const { t, i18n } = useTranslation('common');
  const { key, lockedUntil } = getPasswordConfirmationErrorText(error, attemptedAt);
  const time = lockedUntil ? formatClockTime(lockedUntil, i18n.language) : undefined;
  return <Callout className={styles.wrapCallout} title={t(key, { time })} tone="destructive" />;
};

/** Lives only while the dialog is open, and the password with it. */
const PasswordActionForm = ({
  title,
  description,
  submitLabel,
  submitVariant,
  refusal,
  error,
  isPending,
  attemptedAt,
  onCancel,
  onConfirm,
}: TPasswordActionFormProps) => {
  const { t } = useTranslation('user');
  const { register, handleSubmit, control } = useForm<TConfirmPasswordInput>({
    resolver: zodResolver(confirmPasswordSchema),
    defaultValues: { password: '' },
  });
  const password = useWatch({ control, name: 'password' });
  const hasRefusal = refusal !== undefined && refusal !== null;

  return (
    <form
      noValidate
      className={styles.dialogForm}
      onSubmit={handleSubmit((values) => onConfirm(values.password))}
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className={styles.wrapText}>{description}</DialogDescription>
      </DialogHeader>
      {refusal}
      {error && !hasRefusal ? <PasswordError attemptedAt={attemptedAt} error={error} /> : null}
      <Field>
        <FieldLabel className={styles.required} htmlFor="user-own-password">
          {t('form.password')}
        </FieldLabel>
        <Input
          aria-describedby="user-own-password-hint"
          aria-required="true"
          autoComplete="current-password"
          id="user-own-password"
          maxLength={LOGIN_PASSWORD_MAX_LENGTH}
          type="password"
          {...register('password')}
        />
        <p className={cn(styles.hint, 'mindra-text-xs-regular')} id="user-own-password-hint">
          {t('action.passwordHint')}
        </p>
      </Field>
      <DialogFooter className={styles.dialogFooter}>
        <Button onClick={onCancel} type="button" variant="outline">
          {t('action.cancel')}
        </Button>
        <Button
          disabled={isPending || password === '' || hasRefusal}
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
 * A sensitive action of the account page with its own words (FIN-01 QT-03b; Figma 739:87689,
 * 736:331139, 739:89266): what will happen, the user's own password, and a button named after
 * the action. Takes the `dialog` of `usePasswordConfirmation`.
 */
export const PasswordActionDialog = ({ isOpen, ...form }: IPasswordActionDialogProps) => (
  <Dialog onOpenChange={form.onCancel} open={isOpen}>
    <PasswordActionForm {...form} />
  </Dialog>
);
