import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { hasErrorCode, readView } from '@/lib';
import { Button, cn, FieldError, Skeleton } from '@mindra-ui';

import { useHistoryDays } from '../use-history-days';
import { HistoryCard } from './history-card';
import { HistoryDayField } from './history-day-field';
import { HistoryFailure } from './history-failure';
import styles from './record-history.module.css';

import type { ReactNode } from 'react';

import type { IHistoryRange } from '@/lib';

import type { THistoryQuery } from '../types';

export interface IHistoryPanelProps<TEntry> {
  /** The pages read for `range`, from the newest changes on. */
  query: THistoryQuery<TEntry>;
  range: IHistoryRange;
  onRangeChange: (range: IHistoryRange) => void;
  /** The changes read, newest first. Not asked for while there is none. */
  renderEntries: (entries: TEntry[]) => ReactNode;
  /** Puts the changes in a card under this title, as a tab of a page draws them (Figma 823:12096). */
  title?: string;
  /** What is said of the number of changes; `null` where the screen already says their order. */
  formatNote?: ((count: number) => string) | null;
  /** Said where the days leave no change; left out, in the words of FIN-01 (Bảng 3.8). */
  emptyInRange?: string;
  /**
   * The panel fills a card of the page that pads nothing: the changes run edge to edge, the rest
   * keeps off the edge.
   */
  isFlush?: boolean;
}

/**
 * "Lịch sử thay đổi" of any record (FIN-21 UC-03): two days that narrow it, then its changes,
 * newest first, 20 at a time. How a change reads is up to the feature that owns the record.
 */
export const HistoryPanel = <TEntry,>({
  query,
  range,
  onRangeChange,
  renderEntries,
  title,
  formatNote,
  emptyInRange,
  isFlush = false,
}: IHistoryPanelProps<TEntry>) => {
  const { t } = useTranslation('common');
  const days = useHistoryDays(range, onRangeChange);
  const composeCount = (count: number): string => t('history.count', { count });
  const { error } = query;
  const isNarrowed = range.from !== null || range.to !== null;
  // Whoever may no longer read the history keeps none of it on screen; an older page that could
  // not be read leaves the newer ones there.
  const isForbidden = hasErrorCode(error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden);
  const isOnlyMoreFailed = query.isFetchNextPageError && !isForbidden;
  // The lines read stay while reading them again fails, which is told under them: the notice over
  // the page would be behind the dialog a history may open in.
  const { data, failure, reloadFailure, waiting } = readView({
    data: query.data,
    error: isOnlyMoreFailed ? null : error,
    fetchStatus: query.fetchStatus,
  });
  const isUnread = failure !== null || waiting === 'offline';
  const total = data?.pages[0]?.meta.total ?? 0;
  const composeNote = formatNote === undefined ? composeCount : formatNote;
  const note = total > 0 && composeNote ? composeNote(total) : null;

  const renderFailure = () => (
    <HistoryFailure
      error={error}
      onRetry={() => {
        void query.refetch();
      }}
    />
  );

  const renderMore = () => {
    const readMore = (): void => {
      void query.fetchNextPage();
    };
    if (isOnlyMoreFailed) return <HistoryFailure error={error} onRetry={readMore} />;
    if (!query.hasNextPage) return null;
    return (
      <Button
        aria-busy={query.isFetchingNextPage}
        className={styles.more}
        disabled={query.isFetchingNextPage}
        onClick={readMore}
        variant="outline"
      >
        {t('history.more')}
      </Button>
    );
  };

  const renderNothing = () => (
    <p className={cn(styles.muted, 'mindra-text-sm-regular')}>
      {isNarrowed ? (emptyInRange ?? t('history.emptyInRange')) : t('history.empty')}
    </p>
  );

  const isReloadFailed = reloadFailure !== null && !query.isFetchingNextPage;
  const renderChanges = () => {
    if (isUnread) return renderFailure();
    if (!data) return <Skeleton aria-busy="true" className={styles.skeleton} />;
    const entries = data.pages.flatMap(({ items }) => items);
    return (
      <>
        {entries.length === 0 ? (
          renderNothing()
        ) : (
          <div className={styles.entries}>{renderEntries(entries)}</div>
        )}
        {renderMore()}
        {isReloadFailed ? renderFailure() : null}
      </>
    );
  };

  return (
    <div className={cn(styles.panel, isFlush && styles.flush)}>
      <div className={styles.range}>
        <div className={styles.days}>
          {(['from', 'to'] as const).map((box) => (
            <HistoryDayField
              key={box}
              isInvalid={days.isInvalid(box)}
              label={t(`history.${box}`)}
              onDay={(day) => days.giveDay(box, day)}
              onText={(text) => days.giveText(box, text)}
            />
          ))}
        </div>
        <FieldError>{days.isBackwards ? t('history.daysOrder') : null}</FieldError>
      </div>
      {title === undefined ? (
        <>
          {note === null ? null : (
            <p className={cn(styles.muted, 'mindra-text-xs-regular')}>{note}</p>
          )}
          {renderChanges()}
        </>
      ) : (
        <HistoryCard note={note} title={title}>
          {renderChanges()}
        </HistoryCard>
      )}
    </div>
  );
};
