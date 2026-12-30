import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { cn } from '@mindra-ui';

import { useJournalEntryHistoryQuery } from '../hooks';
import styles from './journal-entry-detail.module.css';

import type { IUserRef } from '@finny/shared';

export interface IEntryHistoryEvent {
  /** `null`: the system itself. */
  actor: IUserRef | null;
  /** What was done, in the words of the page: "ghi sổ". */
  action: string;
  at: string;
}

interface IEntryHistoryNoteProps {
  /** Newest first; left out while they load. */
  events: readonly IEntryHistoryEvent[] | undefined;
  isFailed: boolean;
}

/**
 * "Lịch sử thay đổi" at the foot of the page of an entry, a line for each thing done (Figma
 * 3424:641195 of v0.5.0). It is a note, not a card: it waits quietly while it loads.
 */
export const EntryHistoryNote = ({ events, isFailed }: IEntryHistoryNoteProps) => {
  const { t } = useTranslation('journalBook');
  const labelId = useId();

  if (isFailed) {
    return (
      <p className={cn(styles.history, 'mindra-text-xs-regular')}>{t('entry.history.failed')}</p>
    );
  }
  if (!events || events.length === 0) return null;

  return (
    <div className={cn(styles.history, 'mindra-text-xs-regular')}>
      <p className={styles.historyLabel} id={labelId}>
        {t('entry.history.label')}
      </p>
      <ul aria-labelledby={labelId} className={styles.historyEvents}>
        {events.map(({ actor, action, at }) => (
          <li key={`${at} ${action}`}>
            {t('entry.history.event', {
              actor: actor?.name ?? t('entry.history.system'),
              action,
              at: formatVnDateTime(new Date(at)),
            })}
          </li>
        ))}
      </ul>
    </div>
  );
};

/** What the audit log holds of an entry. */
export const EntryHistoryLine = ({ entryId }: { entryId: string }) => {
  const { t } = useTranslation('journalBook');
  const { data, isError } = useJournalEntryHistoryQuery(entryId);
  const events = data?.map(({ actor, action, at }) => ({
    actor,
    action: t(`entry.history.action.${action}`),
    at,
  }));

  return <EntryHistoryNote events={events} isFailed={isError} />;
};
