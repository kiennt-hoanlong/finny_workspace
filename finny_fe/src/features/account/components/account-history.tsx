import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { cn, Skeleton } from '@mindra-ui';

import { describeHistoryEntry } from '../account-view';
import { useAccountHistoryQuery } from '../hooks';
import styles from './account.module.css';

/** "Lịch sử thay đổi" of the detail (UC 4.1 bước 5): the newest first, from the audit log. */
export const AccountHistory = ({ id }: { id: string }) => {
  const { t } = useTranslation('account');
  const { data, error } = useAccountHistoryQuery(id);

  if (error) throw error;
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
