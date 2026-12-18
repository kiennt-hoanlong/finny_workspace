import { EDiscrepancyResolution } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { BookPager, formatMonth, useBalanceFormat } from '@/features/journal';
import { Card, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { formatAmount } from '../format';
import { AccountLink } from './account-link';
import { CardHead } from './card-head';
import styles from './reconciliation.module.css';
import { ResolutionResult } from './resolution-result';
import { LineStatusBadge } from './status-badges';
import { useLineLabels } from './use-line-labels';

import type { IBalanceDiscrepancyPage, IReconciliationRun } from '@finny/shared';

/** Header of each column, in the order of Figma 747:53914. `true`: a column of amounts. */
const COLUMNS = [
  ['period', false],
  ['account', false],
  ['party', false],
  ['storedBalance', true],
  ['recomputedBalance', true],
  ['difference', true],
  ['resolutionStatus', false],
] as const;

interface IRecalculationLinesCardProps {
  run: IReconciliationRun;
  lines: IBalanceDiscrepancyPage;
  /** The lines are those the run closed; otherwise those it still finds (12a). */
  isClosedList: boolean;
  onPageChange: (page: number) => void;
}

/**
 * The lines of a recalculation: "Dòng chênh lệch đã đóng" (Figma 747:53914) with how they were
 * closed, or "Dòng chênh lệch còn lại" (Figma 1475:297107), which nothing closed.
 */
export const RecalculationLinesCard = ({
  run,
  lines,
  isClosedList,
  onPageChange,
}: IRecalculationLinesCardProps) => {
  const { t } = useTranslation('reconciliation');
  const formatBalance = useBalanceFormat();
  const { getParty } = useLineLabels();
  const title = isClosedList ? t('lines.closedTitle') : t('lines.remainingTitle');

  return (
    <Card className={styles.listCard}>
      <CardHead aside={t('lines.count', { count: lines.meta.total })} title={title} />
      <div className={styles.scroll}>
        <DataGrid aria-label={title}>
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
            {lines.items.map((line) => (
              <GridRow key={line.id}>
                <GridCell>{formatMonth(line.period.startDate)}</GridCell>
                <GridCell type="link">
                  <AccountLink account={line.account} period={line.period} />
                </GridCell>
                <GridCell title={line.party?.name}>{getParty(line)}</GridCell>
                <GridCell type="number">{formatBalance(line.storedClosing)}</GridCell>
                <GridCell type="number">{formatBalance(line.recomputedClosing)}</GridCell>
                <GridCell type="number">{formatAmount(line.difference)}</GridCell>
                <GridCell type="status">
                  <LineStatusBadge status={line.status} />
                </GridCell>
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      </div>
      {lines.meta.totalPages > 1 ? (
        <BookPager meta={lines.meta} onPageChange={onPageChange} />
      ) : null}
      {isClosedList ? (
        <ResolutionResult
          resolution={EDiscrepancyResolution.Recalculation}
          resolvedAt={run.finishedAt}
          resolver={run.triggeredBy}
        />
      ) : null}
    </Card>
  );
};
