import { useTranslation } from 'react-i18next';

import { ReadFailure } from '@/features/approval';
import { formatVnDateTime, isApiError, useKeptRead } from '@/lib';
import { cn, Skeleton } from '@mindra-ui';

import { describeHistoryEntry } from '../account-view';
import { useAccountHistoryQuery } from '../hooks';
import { useAccountErrorText } from '../use-account-error-text';
import styles from './account.module.css';

/**
 * "Lịch sử thay đổi" of the detail (UC 4.1 bước 5): the newest first, from the audit log. A failure
 * is said here: the tree, the detail and an open form stay. An account deleted meanwhile has none to
 * read.
 */
export const AccountHistory = ({ id }: { id: string }) => {
  const { t } = useTranslation('account');
  const errorText = useAccountErrorText();
  const { data, failure } = useKeptRead(useAccountHistoryQuery(id), { isKeptWhenRefused: true });

  if (failure && isApiError(failure.error, 404)) return null;
  if (failure) {
    return (
      <ReadFailure describeError={errorText} error={failure.error} onRetry={failure.onRetry} />
    );
  }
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
