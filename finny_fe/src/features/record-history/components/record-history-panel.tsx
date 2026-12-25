import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { hasErrorCode, isReadLost } from '@/lib';
import { Button, cn, FieldError, Skeleton } from '@mindra-ui';

import { useHistoryDays } from '../use-history-days';
import { HistoryDayField } from './history-day-field';
import { HistoryFailure } from './history-failure';
import { RecordHistoryTable } from './record-history-table';
import styles from './record-history.module.css';

import type { IRecordHistoryEntry } from '@finny/shared';

import type { IHistoryRange } from '@/lib';

import type { IHistoryEntryText, THistoryQuery } from '../types';

interface IRecordHistoryPanelProps {
  /** The pages read for `range`, from the newest changes on. */
  query: THistoryQuery;
  range: IHistoryRange;
  onRangeChange: (range: IHistoryRange) => void;
  formatEntry: (entry: IRecordHistoryEntry) => IHistoryEntryText;
}

/**
 * "Lịch sử thay đổi" of a record (FIN-01 QT-34 e, Bảng 3.8; FIN-21 UC-03): two days that narrow
 * it, then its changes, newest first, 20 at a time.
 */
export const RecordHistoryPanel = ({
  query,
  range,
  onRangeChange,
  formatEntry,
}: IRecordHistoryPanelProps) => {
  const { t } = useTranslation('common');
  const days = useHistoryDays(range, onRangeChange);
  const { data, error } = query;
  const isNarrowed = range.from !== null || range.to !== null;
  // Whoever may no longer read the history keeps none of it on screen; an older page that could
  // not be read leaves the newer ones there.
  const isForbidden = hasErrorCode(error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden);
  const isOnlyMoreFailed = query.isFetchNextPageError && !isForbidden;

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

  const renderChanges = () => {
    if ((error || isReadLost(query)) && !isOnlyMoreFailed) {
      return (
        <HistoryFailure
          error={error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      );
    }
    if (!data) return <Skeleton aria-busy="true" className={styles.skeleton} />;
    const entries = data.pages.flatMap(({ items }) => items);
    if (entries.length === 0) {
      return (
        <p className={cn(styles.muted, 'mindra-text-sm-regular')}>
          {t(isNarrowed ? 'history.emptyInRange' : 'history.empty')}
        </p>
      );
    }
    return (
      <>
        <p className={cn(styles.muted, 'mindra-text-xs-regular')}>
          {t('history.count', { count: data.pages[0]?.meta.total })}
        </p>
        <RecordHistoryTable entries={entries} formatEntry={formatEntry} />
        {renderMore()}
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
      {renderChanges()}
    </div>
  );
};
