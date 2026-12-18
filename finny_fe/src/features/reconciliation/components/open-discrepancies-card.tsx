import { EDiscrepancyStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { BookPager, formatMonth, useBalanceFormat } from '@/features/journal';
import {
  Card,
  cn,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { formatAmount } from '../format';
import { AccountLink } from './account-link';
import { CardHead } from './card-head';
import styles from './reconciliation.module.css';
import { LineStatusBadge } from './status-badges';
import { useLineLabels } from './use-line-labels';

import type { IOpenDiscrepancyGroup, IPaginationMeta } from '@finny/shared';

/** Header of each column, in the order of Figma 745:26818. `true`: a column of amounts. */
const COLUMNS = [
  ['period', false],
  ['account', false],
  ['party', false],
  ['storedBalance', true],
  ['recomputedBalance', true],
  ['difference', true],
  ['firstRun', false],
  ['lastRun', false],
  ['note', false],
  ['status', false],
] as const;

interface IOpenDiscrepanciesCardProps {
  groups: IOpenDiscrepancyGroup[];
  meta: IPaginationMeta;
  /** `discrepancyId` of the row the "Xử lý chênh lệch" card is about. */
  selectedId: string | undefined;
  isBusy: boolean;
  onSelect: (discrepancyId: string) => void;
  onPageChange: (page: number) => void;
}

/**
 * The card "Dòng chưa xử lý" (Figma 745:26818; bước 6): every balance that still differs, one row
 * per period, account and party, with the first and the last run that found it. A row that waits
 * has no note yet: the note is written when it is marked.
 */
export const OpenDiscrepanciesCard = ({
  groups,
  meta,
  selectedId,
  isBusy,
  onSelect,
  onPageChange,
}: IOpenDiscrepanciesCardProps) => {
  const { t } = useTranslation('reconciliation');
  const formatBalance = useBalanceFormat();
  const { getParty, getRunName } = useLineLabels();

  return (
    <Card aria-busy={isBusy} className={styles.listCard}>
      <CardHead aside={t('open.order')} title={t('open.title')} />
      {groups.length > 0 ? (
        <div className={styles.scroll}>
          <DataGrid aria-label={t('open.title')}>
            <GridHead>
              <GridRow>
                {COLUMNS.map(([column, isAmount]) => (
                  <GridHeaderCell key={column} type={isAmount ? 'number' : 'text'}>
                    {t(`lines.column.${column}`)}
                  </GridHeaderCell>
                ))}
              </GridRow>
            </GridHead>
            <GridBody>
              {groups.map((group) => (
                <GridRow
                  key={group.discrepancyId}
                  className={styles.clickableRow}
                  isSelected={group.discrepancyId === selectedId}
                  onClick={() => onSelect(group.discrepancyId)}
                >
                  <GridCell>
                    <button className={styles.rowButton} type="button">
                      {formatMonth(group.period.startDate)}
                    </button>
                  </GridCell>
                  <GridCell type="link">
                    <AccountLink account={group.account} period={group.period} />
                  </GridCell>
                  <GridCell title={group.party?.name}>{getParty(group)}</GridCell>
                  <GridCell type="number">{formatBalance(group.storedClosing)}</GridCell>
                  <GridCell type="number">{formatBalance(group.recomputedClosing)}</GridCell>
                  <GridCell className={styles.mismatch} type="number">
                    {formatAmount(group.difference)}
                  </GridCell>
                  <GridCell>{getRunName(group.firstRun)}</GridCell>
                  <GridCell>{getRunName(group.lastRun)}</GridCell>
                  <GridCell />
                  <GridCell type="status">
                    <LineStatusBadge status={EDiscrepancyStatus.Open} />
                  </GridCell>
                </GridRow>
              ))}
            </GridBody>
          </DataGrid>
        </div>
      ) : (
        <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('open.empty')}</p>
      )}
      {meta.totalPages > 1 ? <BookPager meta={meta} onPageChange={onPageChange} /> : null}
    </Card>
  );
};
