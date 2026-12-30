import { useCallback } from 'react';

import { EMAIL_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { LimitedInput } from '@mindra-ui';

import { useAccessReviewParams } from '../hooks';
import { useTypedSearch } from '../use-typed-search';

/** The search box of "Rà soát quyền" (UC 4.12, step 2): a name or an email. */
export const ReviewSearchInput = ({ className }: { className?: string }) => {
  const { t } = useTranslation(['accessReview', 'common']);
  const [{ q }, setParams] = useAccessReviewParams();
  const search = useCallback(
    (text: string): void => {
      void setParams({ q: text || null, page: null });
    },
    [setParams],
  );
  const { text, setText } = useTypedSearch(q, search);

  return (
    <LimitedInput
      aria-label={t('review.search')}
      cutNote={t('common:input.cut', { field: t('review.searchField'), max: EMAIL_MAX_LENGTH })}
      maxLength={EMAIL_MAX_LENGTH}
      onChange={(event) => setText(event.target.value)}
      placeholder={t('review.search')}
      type="search"
      value={text}
      wrapperClassName={className}
    />
  );
};
