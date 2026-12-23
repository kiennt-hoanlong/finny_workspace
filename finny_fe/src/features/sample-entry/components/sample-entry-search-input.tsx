import { useEffect, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { LimitedInput } from '@mindra-ui';

import { SAMPLE_ENTRY_SEARCH_DEBOUNCE_MS, SAMPLE_ENTRY_SEARCH_MAX_LENGTH } from '../config';
import { useSampleEntryPageParams } from '../hooks';

/**
 * "Tìm mã, tên, từ khóa" (4.11 bước 1): also the debit and credit accounts, without marks. The text
 * shows at once; the URL, and with it the request, follows once typing pauses. A search changed
 * elsewhere (back button) refills the box.
 */
export const SampleEntrySearchInput = ({ className }: { className?: string }) => {
  const { t } = useTranslation('sampleEntry');
  const [{ q }, setParams] = useSampleEntryPageParams();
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
    }, SAMPLE_ENTRY_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, q, setParams]);

  return (
    <LimitedInput
      aria-label={t('filter.search')}
      maxLength={SAMPLE_ENTRY_SEARCH_MAX_LENGTH}
      onChange={(event) => setText(event.target.value)}
      placeholder={t('filter.search')}
      type="search"
      value={text}
      wrapperClassName={className}
      cutNote={t('error.cut', {
        field: t('filter.searchField'),
        max: SAMPLE_ENTRY_SEARCH_MAX_LENGTH,
      })}
    />
  );
};
