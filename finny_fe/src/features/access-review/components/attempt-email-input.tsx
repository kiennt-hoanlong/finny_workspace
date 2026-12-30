import { useCallback } from 'react';

import { EMAIL_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Input } from '@mindra-ui';

import { useSessionsParams } from '../hooks';
import { useTypedSearch } from '../use-typed-search';

/** "Tìm theo email" of the attempts tab. */
export const AttemptEmailInput = ({ className }: { className?: string }) => {
  const { t } = useTranslation('accessReview');
  const [{ email }, setParams] = useSessionsParams();
  const search = useCallback(
    (text: string): void => {
      void setParams({ email: text || null, page: null });
    },
    [setParams],
  );
  const { text, setText } = useTypedSearch(email, search);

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
