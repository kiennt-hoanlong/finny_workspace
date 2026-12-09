import { LOGIN_PASSWORD_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Button, Field, FieldError, FieldGroup, FieldLabel, Input } from '@mindra-ui';

import { AFTER_LOGIN_PATH } from '../config';
import { useLoginMutation } from '../hooks';
import { loginSchema } from '../schemas';
import { LoginFormAlert } from './login-form-alert';
import styles from './login-form.module.css';
import { PasswordInput } from './password-input';

import type { TLoginInput } from '../schemas';

/** After login, returns to ?next= when present. */
export const LoginForm = () => {
  const { t } = useTranslation('common');
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('next') ?? AFTER_LOGIN_PATH;
  const { mutate, isPending, error, submittedAt } = useLoginMutation(redirectTo);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TLoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const handleLogin = (values: TLoginInput): void => mutate(values);

  return (
    <form noValidate onSubmit={handleSubmit(handleLogin)}>
      <FieldGroup>
        <LoginFormAlert attemptedAt={submittedAt} error={error} />
        <Field data-invalid={Boolean(errors.email)}>
          <FieldLabel className={styles.required} htmlFor="login-email">
            {t('auth.email')}
          </FieldLabel>
          <Input
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
            id="login-email"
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
            id="login-password"
            maxLength={LOGIN_PASSWORD_MAX_LENGTH}
            {...register('password')}
          />
          {errors.password?.message ? <FieldError>{t(errors.password.message)}</FieldError> : null}
        </Field>
        <Button disabled={isPending} type="submit">
          {isPending ? t('auth.submitting') : t('auth.submit')}
        </Button>
        <p className={styles.hint}>{t('auth.forgotPassword')}</p>
      </FieldGroup>
    </form>
  );
};
