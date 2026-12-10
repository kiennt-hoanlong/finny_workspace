import { useEffect, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { Input } from '@mindra-ui';

import { USER_SEARCH_MAX_LENGTH } from '../api';
import { useUserListParams } from '../hooks';
import { USER_SEARCH_DEBOUNCE_MS } from '../search-params';

/**
 * Search box of the user list. The text shows at once; the URL, and with it the request, follows
 * once typing pauses. A search changed elsewhere (back button) refills the box.
 */
export const UserSearchInput = ({ className }: { className?: string }) => {
  const { t } = useTranslation('user');
  const [{ q }, setParams] = useUserListParams();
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
    }, USER_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, q, setParams]);

  return (
    <Input
      aria-label={t('list.search')}
      className={className}
      maxLength={USER_SEARCH_MAX_LENGTH}
      onChange={(event) => setText(event.target.value)}
      placeholder={t('list.search')}
      type="search"
      value={text}
    />
  );
};
