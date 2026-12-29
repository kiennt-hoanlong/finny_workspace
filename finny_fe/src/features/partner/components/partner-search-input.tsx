import { useEffect, useState } from 'react';

import { PARTNER_SEARCH_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Input } from '@mindra-ui';

import { PARTNER_SEARCH_DEBOUNCE_MS } from '../search-params';
import { usePartnerListParams } from '../use-partner-list';

/**
 * Search box of the partner list. The text shows at once; the URL, and with it the request, follows
 * once typing pauses, or at once when the box is left: "Xuất ra Excel" pressed right after typing
 * reads the search from the URL. A search changed elsewhere (clear filters, back button) refills
 * the box.
 */
export const PartnerSearchInput = ({ className }: { className?: string }) => {
  const { t } = useTranslation('partner');
  const [{ q }, setParams] = usePartnerListParams();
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
    }, PARTNER_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, q, setParams]);

  // Once `q` is the text, the effect above clears the pending timer and sets no new one.
  const searchNow = (): void => {
    if (text !== q) void setParams({ q: text || null, page: null });
  };

  return (
    <Input
      aria-label={t('list.search')}
      className={className}
      maxLength={PARTNER_SEARCH_MAX_LENGTH}
      onBlur={searchNow}
      onChange={(event) => setText(event.target.value)}
      placeholder={t('list.search')}
      type="search"
      value={text}
    />
  );
};
