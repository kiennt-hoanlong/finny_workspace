import { ECashSourceStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { getCashSourceActions, getCashSourceLabels } from '../cash-source-view';
import { CASH_SOURCE_SORT_KEYS } from '../search-params';
import { AccountNumberCell } from './account-number-cell';
import { CashSourceLedgerLink } from './cash-source-ledger-link';
import { CashSourceRowActions } from './cash-source-row-actions';
import { CashSourceSortHeader } from './cash-source-sort-header';
import styles from './cash-source.module.css';

import type { ICashSource } from '@finny/shared';

import type { TBadgeVariant } from '@mindra-ui';

import type { TCashSourceAction, TCashSourceLabel } from '../cash-source-view';

/** QT-93 a: the row selected after a write or a link is brought into view. */
const scrollIntoView = (row: HTMLTableRowElement | null): void => {
  row?.scrollIntoView({ block: 'nearest' });
};

interface ICashSourceTableProps {
  rows: ICashSource[];
  selectedId: string | null;
  /** Each button shows with its cell of FIN-02 at an active company (QT-63, QT-16.2). */
  canUpdate: boolean;
  canDelete: boolean;
  /** "Xem sổ", for View of FIN-13. */
  canViewLedger: boolean;
  isBusy: boolean;
  onAction: (action: TCashSourceAction, source: ICashSource) => void;
}

const STATUS_VARIANTS: Record<ECashSourceStatus, TBadgeVariant> = {
  [ECashSourceStatus.Pending]: 'warning',
  [ECashSourceStatus.Active]: 'success',
  [ECashSourceStatus.Inactive]: 'secondary',
};

const LABEL_VARIANTS: Record<TCashSourceLabel, TBadgeVariant> = {
  pendingCustodian: 'warning',
  pendingReactivate: 'warning',
  pendingDeactivate: 'warning',
  needsCustodianChange: 'destructive',
};

/**
 * The sources of the working company by code (UC 4.16 bước 1; Figma 743:122734, 753:29185): code,
 * name, kind, bank, account number, currency, account, custodian, status with what waits,
 * "Tệp xác nhận" with "Thiếu tệp" (3f), and the buttons of the row.
 */
export const CashSourceTable = ({
  rows,
  selectedId,
  canUpdate,
  canDelete,
  canViewLedger,
  isBusy,
  onAction,
}: ICashSourceTableProps) => {
  const { t } = useTranslation('cashSource');

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          {CASH_SOURCE_SORT_KEYS.map((column) => (
            <CashSourceSortHeader key={column} column={column} />
          ))}
          <GridHeaderCell>{t('column.file')}</GridHeaderCell>
          <GridHeaderCell>{t('column.actions')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row) => (
          <GridRow
            key={row.id}
            ref={row.id === selectedId ? scrollIntoView : undefined}
            isSelected={row.id === selectedId}
          >
            <GridCell>{row.code}</GridCell>
            <GridCell>{row.name}</GridCell>
            <GridCell>{t(`kind.${row.kind}`)}</GridCell>
            <GridCell>{row.bank?.shortName ?? row.walletProvider}</GridCell>
            <GridCell>
              <AccountNumberCell source={row} />
            </GridCell>
            <GridCell>{row.currencyCode}</GridCell>
            <GridCell>{row.account.code}</GridCell>
            <GridCell>{row.custodian.fullName}</GridCell>
            <GridCell type="status">
              <span className={styles.labels}>
                <Badge variant={STATUS_VARIANTS[row.status]}>{t(`status.${row.status}`)}</Badge>
                {getCashSourceLabels(row).map((label) => (
                  <Badge key={label} variant={LABEL_VARIANTS[label]}>
                    {t(`label.${label}`)}
                  </Badge>
                ))}
              </span>
            </GridCell>
            <GridCell type="status">
              {row.isMissingFile ? <Badge variant="warning">{t('label.missingFile')}</Badge> : null}
            </GridCell>
            <GridCell>
              <span className={styles.rowActions}>
                {canViewLedger ? <CashSourceLedgerLink source={row} /> : null}
                <CashSourceRowActions
                  actions={getCashSourceActions(row, { canUpdate, canDelete })}
                  code={row.code}
                  isBusy={isBusy}
                  onAction={(action) => onAction(action, row)}
                />
              </span>
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
