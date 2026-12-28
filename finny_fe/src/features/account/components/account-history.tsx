import { useTranslation } from 'react-i18next';

import { formatVnDateTime, isApiError } from '@/lib';
import { cn, Skeleton } from '@mindra-ui';

import { describeHistoryEntry } from '../account-view';
import { useAccountHistoryQuery } from '../hooks';
import styles from './account.module.css';

/**
 * "Lịch sử thay đổi" of the detail (UC 4.1 bước 5): the newest first, from the audit log. It is read
 * again behind an open form: a failure then keeps the lines there are, so the form is not lost to
 * the error page. An account deleted meanwhile has none to read.
 */
export const AccountHistory = ({ id }: { id: string }) => {
  const { t } = useTranslation('account');
  const { data, error } = useAccountHistoryQuery(id);

  if (!data && isApiError(error) && error.status === 404) return null;
  if (!data && error) throw error;
  if (!data) return <Skeleton aria-busy="true" />;
  if (data.items.length === 0) {
    return <p className={cn(styles.muted, 'mindra-text-sm-regular')}>{t('detail.historyEmpty')}</p>;
  }
  return (
    <ul className={styles.historyList}>
      {data.items.map((entry) => (
        <li key={entry.id} className="mindra-text-sm-regular">
          <span className={styles.muted}>
            {formatVnDateTime(new Date(entry.occurredAt))} · {entry.actorName}
          </span>
          <br />
          {describeHistoryEntry(entry, t)}
        </li>
      ))}
    </ul>
  );
};
