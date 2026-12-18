import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { cn } from '@mindra-ui';

import { useJournalEntryHistoryQuery } from '../hooks';
import styles from './journal-entry-detail.module.css';

/**
 * The line "Lịch sử thay đổi" at the foot of the page (Figma 736:291821, V3): what the audit log
 * holds of the entry, newest first. It is a note, not a card: it waits quietly while it loads.
 */
export const EntryHistoryLine = ({ entryId }: { entryId: string }) => {
  const { t } = useTranslation('journalBook');
  const { data, isError } = useJournalEntryHistoryQuery(entryId);

  if (isError) {
    return (
      <p className={cn(styles.history, 'mindra-text-xs-regular')}>{t('entry.history.failed')}</p>
    );
  }
  if (!data || data.length === 0) return null;

  const events = data
    .map((event) =>
      t('entry.history.event', {
        actor: event.actor?.name ?? t('entry.history.system'),
        action: t(`entry.history.action.${event.action}`),
        at: formatVnDateTime(new Date(event.at)),
      }),
    )
    .join('; ');

  return (
    <p className={cn(styles.history, 'mindra-text-xs-regular')}>
      {t('entry.history.label', { events })}
    </p>
  );
};
