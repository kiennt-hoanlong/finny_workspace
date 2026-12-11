import { useEffect, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { LimitedInput } from '@mindra-ui';

import { EMPLOYEE_SEARCH_MAX_LENGTH } from '../config';
import { useEmployeeListParams } from '../hooks';
import { EMPLOYEE_SEARCH_DEBOUNCE_MS } from '../search-params';

/**
 * Search box of the list: the text shows at once, the URL and the request follow once typing
 * pauses, so a Vietnamese word is never cut while being composed.
 */
export const EmployeeSearchInput = ({ className }: { className?: string }) => {
  const { t } = useTranslation('employee');
  const { t: tCommon } = useTranslation('common');
  const [{ q }, setParams] = useEmployeeListParams();
  const [text, setText] = useState(q);
  const [shownQ, setShownQ] = useState(q);

  if (q !== shownQ) {
    setShownQ(q);
    setText(q);
  }

  useEffect(() => {
    if (text === q) return undefined;
    const timer = window.setTimeout(() => {
      void setParams({ q: text || null, page: null });
    }, EMPLOYEE_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, q, setParams]);

  return (
    <LimitedInput
      aria-label={t('filter.search')}
      cutNote={tCommon('input.cut', { field: t('filter.search'), max: EMPLOYEE_SEARCH_MAX_LENGTH })}
      maxLength={EMPLOYEE_SEARCH_MAX_LENGTH}
      onChange={(event) => setText(event.target.value)}
      placeholder={t('filter.search')}
      type="search"
      value={text}
      wrapperClassName={className}
    />
  );
};
