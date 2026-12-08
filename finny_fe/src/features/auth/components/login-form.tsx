import { EApiErrorCode, PASSWORD_MIN_LENGTH } from '@finny/shared';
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

const SECONDS_PER_MINUTE = 60;

/** The message for each reason a login is refused. Any other failure is "try again". */
const AUTH_ERROR_BY_CODE: Partial<Record<EApiErrorCode, TAuthError>> = {
  [EApiErrorCode.InvalidCredentials]: 'auth.invalidCredentials',
  [EApiErrorCode.Unauthenticated]: 'auth.invalidCredentials',
  [EApiErrorCode.LoginLocked]: 'auth.rateLimited',
  [EApiErrorCode.RateLimited]: 'auth.rateLimited',
  [EApiErrorCode.ValidationFailed]: 'auth.invalidInput',
  [EApiErrorCode.BadRequest]: 'auth.invalidInput',
};

interface IAuthErrorText {
  key: TAuthError;
  /** How long to wait, for `auth.locked`. */
  minutes?: number;
}

const getAuthError = (error: unknown): IAuthErrorText => {
  // Not an answer from the server at all: the network or this app's server is down.
  if (!isApiError(error)) return { key: 'auth.unavailable' };
  // A lockout that says when it ends: tell the visitor how long to wait.
  if (error.code === EApiErrorCode.LoginLocked && error.retryAfterSeconds !== undefined) {
    return {
      key: 'auth.locked',
      minutes: Math.ceil(error.retryAfterSeconds / SECONDS_PER_MINUTE),
    };
  }
  return { key: AUTH_ERROR_BY_CODE[error.code] ?? 'auth.unavailable' };
};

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
  const authError = error ? getAuthError(error) : null;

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
        {authError ? (
          <FieldError>{t(authError.key, { minutes: authError.minutes })}</FieldError>
        ) : null}
        <Button disabled={isPending} type="submit">
          {isPending ? t('auth.submitting') : t('auth.submit')}
        </Button>
      </FieldGroup>
    </form>
  );
};
