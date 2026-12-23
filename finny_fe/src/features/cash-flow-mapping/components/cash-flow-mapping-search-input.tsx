import { useEffect, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { LimitedInput } from '@mindra-ui';

import { MAPPING_SEARCH_DEBOUNCE_MS, MAPPING_SEARCH_MAX_LENGTH } from '../config';
import { useMappingPageParams } from '../hooks';

/**
 * Search by the number of the contra account (4.19 bước 2). The text
 * shows at once; the URL, and with it the request, follows once typing pauses. A search changed
 * elsewhere (back button) refills the box.
 */
export const CashFlowMappingSearchInput = ({ className }: { className?: string }) => {
  const { t } = useTranslation('cashFlowMapping');
  const [{ q }, setParams] = useMappingPageParams();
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
    }, MAPPING_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, q, setParams]);

  return (
    <LimitedInput
      aria-label={t('filter.search')}
      maxLength={MAPPING_SEARCH_MAX_LENGTH}
      onChange={(event) => setText(event.target.value)}
      placeholder={t('filter.search')}
      type="search"
      value={text}
      wrapperClassName={className}
      cutNote={t('error.cut', {
        field: t('filter.searchField'),
        max: MAPPING_SEARCH_MAX_LENGTH,
      })}
    />
  );
};
