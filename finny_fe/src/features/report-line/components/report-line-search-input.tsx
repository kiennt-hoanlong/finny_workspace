import { useEffect, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { LimitedInput } from '@mindra-ui';

import { REPORT_LINE_SEARCH_DEBOUNCE_MS, REPORT_LINE_SEARCH_MAX_LENGTH } from '../config';
import { useReportLinePageParams } from '../hooks';

/**
 * Search by code or name, without marks (4.5 bước 2). The text
 * shows at once; the URL, and with it the tree, follows once typing pauses. A search changed
 * elsewhere (back button) refills the box.
 */
export const ReportLineSearchInput = ({ className }: { className?: string }) => {
  const { t } = useTranslation('reportLine');
  const [{ q }, setParams] = useReportLinePageParams();
  const [text, setText] = useState(q);
  const [shownQ, setShownQ] = useState(q);

  if (q !== shownQ) {
    setShownQ(q);
    setText(q);
  }

  useEffect(() => {
    if (text === q) return undefined;
    const timer = window.setTimeout(() => {
      void setParams({ q: text || null });
    }, REPORT_LINE_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, q, setParams]);

  return (
    <LimitedInput
      aria-label={t('filter.search')}
      maxLength={REPORT_LINE_SEARCH_MAX_LENGTH}
      onChange={(event) => setText(event.target.value)}
      placeholder={t('filter.search')}
      type="search"
      value={text}
      wrapperClassName={className}
      cutNote={t('error.cut', {
        field: t('filter.searchField'),
        max: REPORT_LINE_SEARCH_MAX_LENGTH,
      })}
    />
  );
};
