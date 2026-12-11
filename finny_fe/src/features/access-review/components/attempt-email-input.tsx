import { useEffect, useState } from 'react';

import { EMAIL_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Input } from '@mindra-ui';

import { ATTEMPT_EMAIL_DEBOUNCE_MS } from '../config';
import { useSessionsParams } from '../hooks';

/**
 * "Tìm theo email" of the attempts tab. The text shows at once; the URL, and with it the
 * request, follows once typing pauses. An email changed elsewhere (back button) refills the box.
 */
export const AttemptEmailInput = ({ className }: { className?: string }) => {
  const { t } = useTranslation('accessReview');
  const [{ email }, setParams] = useSessionsParams();
  const [text, setText] = useState(email);
  const [shownEmail, setShownEmail] = useState(email);

  if (email !== shownEmail) {
    setShownEmail(email);
    setText(email);
  }

  useEffect(() => {
    if (text === email) return undefined;
    const timer = window.setTimeout(() => {
      void setParams({ email: text || null, page: null });
    }, ATTEMPT_EMAIL_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, email, setParams]);

  return (
    <Input
      aria-label={t('attempts.email')}
      className={className}
      maxLength={EMAIL_MAX_LENGTH}
      onChange={(event) => setText(event.target.value)}
      placeholder={t('attempts.email')}
      type="search"
      value={text}
    />
  );
};
