import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { hasErrorCode, readView } from '@/lib';
import { Button, cn, FieldError, Skeleton } from '@mindra-ui';

import { useHistoryDays } from '../use-history-days';
import { HistoryCard } from './history-card';
import { HistoryDayField } from './history-day-field';
import { HistoryFailure } from './history-failure';
import { RecordHistoryTable } from './record-history-table';
import styles from './record-history.module.css';

import type { IHistoryRange } from '@/lib';

import type { TFormatHistoryChange, TFormatHistoryKey, THistoryQuery } from '../types';

interface IRecordHistoryPanelProps {
  /** The pages read for `range`, from the newest changes on. */
  query: THistoryQuery;
  range: IHistoryRange;
  onRangeChange: (range: IHistoryRange) => void;
  /** How the feature words one change of a milestone. */
  formatEntry: TFormatHistoryChange;
  /** Names the values of a record that has no table of fields (the access log). */
  formatKey?: TFormatHistoryKey;
  /** Puts the changes in a card under this title, as a tab of a page draws them (Figma 823:12096). */
  title?: string;
  /** What is said of the number of changes; `null` where the screen already says their order. */
  formatNote?: ((count: number) => string) | null;
}

/**
 * "Lịch sử thay đổi" of a record (FIN-01 QT-34 e, Bảng 3.8; FIN-21 UC-03): two days that narrow
 * it, then its milestones, newest first, 20 at a time.
 */
export const RecordHistoryPanel = ({
  query,
  range,
  onRangeChange,
  formatEntry,
  formatKey,
  title,
  formatNote,
}: IRecordHistoryPanelProps) => {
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

  const isReloadFailed = reloadFailure !== null && !query.isFetchingNextPage;
  const renderChanges = () => {
    if (isUnread) return renderFailure();
    if (!data) return <Skeleton aria-busy="true" className={styles.skeleton} />;
    const entries = data.pages.flatMap(({ items }) => items);
    return (
      <>
        {entries.length === 0 ? (
          <p className={cn(styles.muted, 'mindra-text-sm-regular')}>
            {t(isNarrowed ? 'history.emptyInRange' : 'history.empty')}
          </p>
        ) : (
          <RecordHistoryTable
            // A new range starts from its 20 newest milestones, none of them open (UC-03 A1).
            key={`${String(range.from)}-${String(range.to)}`}
            entries={entries}
            formatEntry={formatEntry}
            formatKey={formatKey}
          />
        )}
        {renderMore()}
        {isReloadFailed ? renderFailure() : null}
      </>
    );
  };

  return (
    <div className={styles.panel}>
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
