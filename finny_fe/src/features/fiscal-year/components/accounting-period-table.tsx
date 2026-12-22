import { ELockStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import {
  Badge,
  DataGrid,
  formatIsoAsVnDate,
  GridActionsCell,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  MenuItem,
} from '@mindra-ui';

import { getPeriodLabel } from '../fiscal-year-view';
import styles from './fiscal-year.module.css';

import type { IAccountingPeriodListItem } from '@finny/shared';

/** What a press on a button of a row asks for. */
export type TPeriodAction = 'lock' | 'reopen' | 'withdraw' | 'history' | 'checkLedger';

interface IAccountingPeriodTableProps {
  periods: IAccountingPeriodListItem[];
  selectedId: string | null;
  /** An inactive company is only read (FIN-01 QT-16.2): no lock, reopening or withdrawal. */
  canWrite: boolean;
  /** The period whose "Kiểm tra sổ" is running: that item is off until the answer. */
  checkingId: string | null;
  onAction: (action: TPeriodAction, period: IAccountingPeriodListItem) => void;
}

/** Figma 752:25193: the row says what may be done; "Rút đề nghị" is only in its menu. */
const isNamedOnRow = (action: TPeriodAction): boolean => action !== 'withdraw';

interface IPeriodRowActionsProps {
  period: IAccountingPeriodListItem;
  actions: TPeriodAction[];
  checkingId: string | null;
  onAction: (action: TPeriodAction, period: IAccountingPeriodListItem) => void;
}

const PeriodRowActions = ({ period, actions, checkingId, onAction }: IPeriodRowActionsProps) => {
  const { t } = useTranslation('fiscalYear');
  const label = actions
    .filter(isNamedOnRow)
    .map((action) => t(`action.${action}`))
    .join(t('period.actionSeparator'));

  return (
    <GridActionsCell
      label={label}
      menuLabel={t('period.actionsOf', {
        actions: label,
        period: getPeriodLabel(period.startDate),
      })}
    >
      {actions.map((action) => (
        <MenuItem
          key={action}
          disabled={action === 'checkLedger' && checkingId === period.id}
          onSelect={() => onAction(action, period)}
        >
          {t(`action.${action}`)}
        </MenuItem>
      ))}
    </GridActionsCell>
  );
};

const COLUMNS = ['number', 'startDate', 'endDate', 'status', 'lockedBy', 'lockedAt', 'note'];

/** The buttons a row shows: each by the right the backend gave on it (bước 1, QT-67). */
const getRowActions = (period: IAccountingPeriodListItem, canWrite: boolean): TPeriodAction[] => {
  const { rights, pendingReopen } = period;
  const actions: TPeriodAction[] = [];
  if (canWrite && rights.canLock) actions.push('lock');
  if (canWrite && rights.canReopen) actions.push('reopen');
  if (canWrite && pendingReopen?.canWithdraw) actions.push('withdraw');
  actions.push('history');
  if (rights.canCheckLedger) actions.push('checkLedger');
  return actions;
};

/**
 * The periods of a year (UC 4.4 bước 1; Figma 743:99905): number, dates, status with the label of
 * a reopen request waiting for the CEO beside it (kiểm thêm 21), who locked it and when, the note
 * of a period locked from the start (QT-14.1 c), and at the end the actions of the row: their
 * names joined by "·", opening the menu of them (Grid Cell Type=Actions).
 */
export const AccountingPeriodTable = ({
  periods,
  selectedId,
  canWrite,
  checkingId,
  onAction,
}: IAccountingPeriodTableProps) => {
  const { t } = useTranslation('fiscalYear');

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          {COLUMNS.map((column) => (
            <GridHeaderCell key={column} type={column === 'number' ? 'number' : undefined}>
              {t(`period.${column}`)}
            </GridHeaderCell>
          ))}
          <GridHeaderCell />
        </GridRow>
      </GridHead>
      <GridBody>
        {periods.map((period) => (
          <GridRow key={period.id} isSelected={period.id === selectedId}>
            <GridCell type="number">{period.number}</GridCell>
            <GridCell>{formatIsoAsVnDate(period.startDate)}</GridCell>
            <GridCell>{formatIsoAsVnDate(period.endDate)}</GridCell>
            <GridCell type="status">
              <span className={styles.statusCell}>
                <Badge variant={period.status === ELockStatus.Open ? 'success' : 'secondary'}>
                  {t(`status.${period.status}`)}
                </Badge>
                {period.pendingReopen ? (
                  <Badge variant="warning">{t('period.pendingReopen')}</Badge>
                ) : null}
              </span>
            </GridCell>
            <GridCell>{period.lockedByName}</GridCell>
            <GridCell>
              {period.lockedAt ? formatVnDateTime(new Date(period.lockedAt)) : null}
            </GridCell>
            <GridCell>{period.isPreLocked ? t('period.preLockedNote') : null}</GridCell>
            <PeriodRowActions
              actions={getRowActions(period, canWrite)}
              checkingId={checkingId}
              onAction={onAction}
              period={period}
            />
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
