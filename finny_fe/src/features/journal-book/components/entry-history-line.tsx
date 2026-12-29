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
 * The line "Lịch sử thay đổi" at the foot of the page of an entry (Figma 736:291821, V3). It is a
 * note, not a card: it waits quietly while it loads.
 */
export const EntryHistoryNote = ({ events, isFailed }: IEntryHistoryNoteProps) => {
  const { t } = useTranslation('journalBook');

  if (isFailed) {
    return (
      <p className={cn(styles.history, 'mindra-text-xs-regular')}>{t('entry.history.failed')}</p>
    );
  }
  if (!events || events.length === 0) return null;

  const told = events.map(({ actor, action, at }) =>
    t('entry.history.event', {
      actor: actor?.name ?? t('entry.history.system'),
      action,
      at: formatVnDateTime(new Date(at)),
    }),
  );

  return (
    <p className={cn(styles.history, 'mindra-text-xs-regular')}>
      {t('entry.history.label', { events: told.join('; ') })}
    </p>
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
