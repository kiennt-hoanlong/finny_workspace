import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { formatClockTime } from '@/lib';
import { Callout } from '@mindra-ui';

import {
  LOGIN_REASON_PARAM,
  LOGIN_REASON_PASSWORD_CHANGED,
  LOGIN_REASON_ROLE_CHANGED,
  LOGIN_REASON_SESSION_ENDED,
} from '../config';
import { getLoginErrorText } from '../format';

interface ILoginFormAlertProps {
  error: unknown;
  attemptedAt: number;
}

/**
 * The note above the login fields: why the last attempt was refused or, before any attempt, that
 * the visitor is here because their session ended or their password was changed.
 */
export const LoginFormAlert = ({ error, attemptedAt }: ILoginFormAlertProps) => {
  const { t, i18n } = useTranslation('common');
  const [searchParams] = useSearchParams();

  if (error) {
    const { key, lockedUntil, failedAttempts } = getLoginErrorText(error, attemptedAt);
    if (!lockedUntil) return <Callout title={t(key)} tone="destructive" />;
    return (
      <Callout title={t('auth.lockTitle')} tone="destructive">
        {t(key, { time: formatClockTime(lockedUntil, i18n.language), attempts: failedAttempts })}
      </Callout>
    );
  }
  const reason = searchParams.get(LOGIN_REASON_PARAM);
  if (reason === LOGIN_REASON_SESSION_ENDED) {
    return <Callout title={t('auth.sessionEnded')} tone="warning" />;
  }
  if (reason === LOGIN_REASON_ROLE_CHANGED) {
    return <Callout title={t('auth.sessionEndedRoleChange')} tone="warning" />;
  }
  if (reason === LOGIN_REASON_PASSWORD_CHANGED) {
    return <Callout title={t('auth.passwordChanged')} tone="success" />;
  }
  return null;
};
