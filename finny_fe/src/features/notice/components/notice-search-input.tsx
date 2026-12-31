import { useEffect, useState } from 'react';

import { NOTICE_SEARCH_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { LimitedInput } from '@mindra-ui';

import { NOTICE_SEARCH_DEBOUNCE_MS } from '../config';
import { useNoticeListParams } from '../hooks';

/**
 * Search box of the list: title, text or related record (UC-02, "Thông tin lưu"). The text shows
 * at once; the URL, and with it the request, follows once typing pauses. A search changed
 * elsewhere (back button, "Xóa bộ lọc") refills the box.
 */
export const NoticeSearchInput = ({ className }: { className?: string }) => {
  const { t } = useTranslation('notice');
  const { t: tCommon } = useTranslation('common');
  const [{ q }, setParams] = useNoticeListParams();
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
    }, NOTICE_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, q, setParams]);

  return (
    <LimitedInput
      aria-label={t('list.search')}
      maxLength={NOTICE_SEARCH_MAX_LENGTH}
      onChange={(event) => setText(event.target.value)}
      placeholder={t('list.search')}
      type="search"
      value={text}
      wrapperClassName={className}
      cutNote={tCommon('input.cut', {
        field: t('list.searchField'),
        max: NOTICE_SEARCH_MAX_LENGTH,
      })}
    />
  );
};
