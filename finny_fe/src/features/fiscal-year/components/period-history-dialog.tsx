import { Fragment } from 'react';

import { EPeriodLockAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ReadFailure } from '@/features/approval';
import { useSessionQuery } from '@/features/auth';
import { formatVnd, formatVnDateTime } from '@/lib';
import {
  Button,
  DataGrid,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { formatLedgerHash, getPeriodLabel } from '../fiscal-year-view';
import { usePeriodHistoryQuery } from '../hooks';
import { usePeriodErrorText } from '../use-period-actions';
import styles from './fiscal-year.module.css';

import type { IAccountingPeriodListItem, IPeriodLockEventView } from '@finny/shared';

const COLUMNS = ['action', 'actor', 'time', 'reason', 'hash'] as const;

/** "Lý do", with what a lock left unclassified (QT-92 d). */
const HistoryReason = ({ event }: { event: IPeriodLockEventView }) => {
  const { t } = useTranslation('fiscalYear');
  const hasUnclassified =
    event.action === EPeriodLockAction.Lock && event.unclassifiedCashCount > 0;

  return (
    <span className={styles.conditionDetail}>
      {event.reason ? <span>{event.reason}</span> : null}
      {hasUnclassified ? (
        <span className={styles.muted}>
          {t('periodHistory.unclassified', {
            count: event.unclassifiedCashCount,
            total: formatVnd(event.unclassifiedCashTotal, t),
          })}
        </span>
      ) : null}
    </span>
  );
};

/**
 * Lịch sử bước 2 (Figma 752:24732): "Sổ đã thay đổi so với lần khóa trước" is a line of its own
 * under the lock it is about, in the column "Lý do".
 */
const LedgerChangedRow = () => {
  const { t } = useTranslation('fiscalYear');

  return (
    <GridRow>
      <GridCell />
      <GridCell />
      <GridCell />
      <GridCell>
        <span className={styles.changedLabel}>{t('periodHistory.ledgerChanged')}</span>
      </GridCell>
      <GridCell />
    </GridRow>
  );
};

const HistoryTable = ({ events }: { events: IPeriodLockEventView[] }) => {
  const { t } = useTranslation('fiscalYear');

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          {COLUMNS.map((column) => (
            <GridHeaderCell key={column}>{t(`periodHistory.${column}`)}</GridHeaderCell>
          ))}
        </GridRow>
      </GridHead>
      <GridBody>
        {events.map((event) => (
          <Fragment key={event.id}>
            <GridRow>
              <GridCell>{t(`periodHistory.actionName.${event.action}`)}</GridCell>
              <GridCell>{event.actorName}</GridCell>
              <GridCell>{formatVnDateTime(new Date(event.occurredAt))}</GridCell>
              <GridCell>
                <HistoryReason event={event} />
              </GridCell>
              <GridCell>
                {event.ledgerHash ? (
                  <span className={styles.hash} title={event.ledgerHash}>
                    {formatLedgerHash(event.ledgerHash)}
                  </span>
                ) : null}
              </GridCell>
            </GridRow>
            {event.isLedgerChanged ? <LedgerChangedRow /> : null}
          </Fragment>
        ))}
      </GridBody>
    </DataGrid>
  );
};

interface IPeriodHistoryDialogProps {
  period: IAccountingPeriodListItem;
  onClose: () => void;
}

/**
 * "Lịch sử" of a period (UC 4.4 Lịch sử bước 1, 2; Figma 752:24732): the locks and reopenings,
 * the newest first, read only (QT-21 b). "Đóng" is its only button.
 */
export const PeriodHistoryDialog = ({ period, onClose }: IPeriodHistoryDialogProps) => {
  const { t } = useTranslation('fiscalYear');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const errorText = usePeriodErrorText('ledgerCheck');
  const { data, error, refetch } = usePeriodHistoryQuery(period.id);

  return (
    <Dialog open className={styles.wideDialog} onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>
          {t('periodHistory.title', { period: getPeriodLabel(period.startDate) })}
        </DialogTitle>
        <DialogDescription>{t('periodHistory.description', { company })}</DialogDescription>
      </DialogHeader>
      {data ? (
        <div className={styles.tableScroll}>
          <HistoryTable events={data} />
        </div>
      ) : null}
      {error ? (
        <ReadFailure
          describeError={errorText}
          error={error}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : null}
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('action.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
