import { PASSWORD_MIN_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { isApiError } from '@/lib';
import { Button, Field, FieldError, FieldGroup, FieldLabel, Input } from '@mindra-ui';

import { AFTER_LOGIN_PATH } from '../config';
import { useLoginMutation } from '../hooks';
import { loginSchema } from '../schemas';

import type { TLoginInput } from '../schemas';
import type { TAuthError } from '../types';

const getAuthError = (error: unknown): TAuthError =>
  isApiError(error, 401) ? 'auth.invalidCredentials' : 'auth.invalidInput';

/** After login, returns to ?next= when present. */
export const LoginForm = () => {
  const { t } = useTranslation('common');
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('next') ?? AFTER_LOGIN_PATH;
  const { mutate, isPending, error } = useLoginMutation(redirectTo);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TLoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const handleLogin = (values: TLoginInput): void => mutate(values);
  const getErrorText = (message?: string): string =>
    message ? t(message, { count: PASSWORD_MIN_LENGTH }) : '';

  return (
    <form noValidate onSubmit={handleSubmit(handleLogin)}>
      <FieldGroup>
        <Field data-invalid={Boolean(errors.email)}>
          <FieldLabel htmlFor="login-email">{t('auth.email')}</FieldLabel>
          <Input
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
            id="login-email"
            type="email"
            {...register('email')}
          />
          {errors.email ? <FieldError>{getErrorText(errors.email.message)}</FieldError> : null}
        </Field>
        <Field data-invalid={Boolean(errors.password)}>
          <FieldLabel htmlFor="login-password">{t('auth.password')}</FieldLabel>
          <Input
            aria-invalid={Boolean(errors.password)}
            autoComplete="current-password"
            id="login-password"
            type="password"
            {...register('password')}
          />
          {errors.password ? (
            <FieldError>{getErrorText(errors.password.message)}</FieldError>
          ) : null}
        </Field>
        {error ? <FieldError>{t(getAuthError(error))}</FieldError> : null}
        <Button disabled={isPending} type="submit">
          {isPending ? t('auth.submitting') : t('auth.submit')}
        </Button>
      </FieldGroup>
    </form>
  );
};
