import { useEffect, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { LimitedInput } from '@mindra-ui';

import { VOUCHER_TYPE_SEARCH_DEBOUNCE_MS, VOUCHER_TYPE_SEARCH_MAX_LENGTH } from '../config';
import { useVoucherTypePageParams } from '../hooks';

/**
 * "Tìm mã, tên loại chứng từ" (4.10 bước 1). The text shows at once; the URL, and with it the
 * request, follows once typing pauses. A search changed elsewhere (back button) refills the box.
 */
export const VoucherTypeSearchInput = ({ className }: { className?: string }) => {
  const { t } = useTranslation('voucherType');
  const [{ q }, setParams] = useVoucherTypePageParams();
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
    }, VOUCHER_TYPE_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, q, setParams]);

  return (
    <LimitedInput
      aria-label={t('filter.search')}
      maxLength={VOUCHER_TYPE_SEARCH_MAX_LENGTH}
      onChange={(event) => setText(event.target.value)}
      placeholder={t('filter.search')}
      type="search"
      value={text}
      wrapperClassName={className}
      cutNote={t('error.cut', {
        field: t('filter.searchField'),
        max: VOUCHER_TYPE_SEARCH_MAX_LENGTH,
      })}
    />
  );
};
