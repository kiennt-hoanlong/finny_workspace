import { ELarkLoginHint, EMAIL_MAX_LENGTH, LOGIN_PASSWORD_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useLocation, useSearchParams } from 'react-router';

import { Button, Field, FieldError, FieldGroup, FieldLabel, LimitedInput } from '@mindra-ui';

import { AFTER_LOGIN_PATH } from '../config';
import { useLoginMutation } from '../hooks';
import { useLarkOpeningNote } from '../lark-opening-context';
import { loginReturnStateSchema, loginSchema } from '../schemas';
import { useIsLoginLocked } from '../use-login-lock';
import { LoginFormAlert } from './login-form-alert';
import styles from './login-form.module.css';
import { PasswordInput } from './password-input';

import type { TLoginInput } from '../schemas';

/** After login, returns to ?next= when present. */
export const LoginForm = () => {
  const { t } = useTranslation('common');
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('next') ?? AFTER_LOGIN_PATH;
  const returning = loginReturnStateSchema.safeParse(useLocation().state);
  const { mutate, isPending, error, submittedAt, variables } = useLoginMutation(redirectTo);
  // Inside Lark: the line under the button, the ticket of the opening, and the lock Lark met (E1).
  const lark = useLarkOpeningNote();
  const refusal = error ? { error, at: submittedAt } : lark.refusal;
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<TLoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: returning.success ? returning.data.email : '', password: '' },
  });

  const email = useWatch({ control, name: 'email' });
  const isLocked = useIsLoginLocked({
    error,
    attemptedAt: submittedAt,
    attemptedEmail: variables?.email,
    email,
  });

  const handleLogin = (values: TLoginInput): void =>
    mutate(lark.ticket === null ? values : { ...values, larkTicket: lark.ticket });

  return (
    <form noValidate onSubmit={handleSubmit(handleLogin)}>
      <FieldGroup>
        <LoginFormAlert attemptedAt={refusal?.at ?? submittedAt} error={refusal?.error} />
        <Field data-invalid={Boolean(errors.email)}>
          <FieldLabel className={styles.required} htmlFor="login-email">
            {t('auth.email')}
          </FieldLabel>
          <LimitedInput
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
            cutNote={t('input.cut', { field: t('auth.email'), max: EMAIL_MAX_LENGTH })}
            id="login-email"
            maxLength={EMAIL_MAX_LENGTH}
            placeholder={t('auth.emailPlaceholder')}
            type="email"
            {...register('email')}
          />
          {errors.email?.message ? <FieldError>{t(errors.email.message)}</FieldError> : null}
        </Field>
        <Field data-invalid={Boolean(errors.password)}>
          <FieldLabel className={styles.required} htmlFor="login-password">
            {t('auth.password')}
          </FieldLabel>
          <PasswordInput
            aria-invalid={Boolean(errors.password)}
            autoComplete="current-password"
            fieldName={t('auth.password')}
            id="login-password"
            maxLength={LOGIN_PASSWORD_MAX_LENGTH}
            placeholder={t('auth.passwordPlaceholder')}
            {...register('password')}
          />
          {errors.password?.message ? <FieldError>{t(errors.password.message)}</FieldError> : null}
        </Field>
        <Button disabled={isPending || isLocked} type="submit">
          {isPending ? t('auth.submitting') : t('auth.submit')}
        </Button>
        {lark.hint === ELarkLoginHint.None ? null : (
          <p className={styles.hint}>{t(`auth.larkHint.${lark.hint}`)}</p>
        )}
        <p className={styles.hint}>{t('auth.forgotPassword')}</p>
      </FieldGroup>
    </form>
  );
};
