import { EDiscrepancyField } from '@finny/shared';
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

import { formatAmount, formatRunDay, isOpenLine } from '../format';
import { AccountLink } from './account-link';
import { CardHead } from './card-head';
import styles from './reconciliation.module.css';
import { LineStatusBadge } from './status-badges';
import { useLineLabels } from './use-line-labels';

import type {
  IBalanceDiscrepancy,
  IBalanceDiscrepancyPage,
  IReconciliationRunRef,
} from '@finny/shared';

/** Header of each column, in the order of Figma 736:356150. `true`: a column of amounts. */
const COLUMNS = [
  ['period', false],
  ['account', false],
  ['party', false],
  ['storedDebit', true],
  ['recomputedDebit', true],
  ['storedCredit', true],
  ['recomputedCredit', true],
  ['storedClosing', true],
  ['recomputedClosing', true],
  ['difference', true],
  ['status', false],
] as const;

interface IRunDiscrepanciesCardProps {
  run: IReconciliationRunRef;
  lines: IBalanceDiscrepancyPage;
  /** The line the "Xử lý chênh lệch" card is about. */
  selectedLineId: string | undefined;
  onSelect: (lineId: string) => void;
  onPageChange: (page: number) => void;
}

/**
 * "Dòng chênh lệch của lượt …" (Figma 736:356150): the three pairs of each line a nightly or a
 * period-lock run found. The figures that differ are red while the line is open (QT-56); the
 * difference is the signed one the server computed.
 */
export const RunDiscrepanciesCard = ({
  run,
  lines,
  selectedLineId,
  onSelect,
  onPageChange,
}: IRunDiscrepanciesCardProps) => {
  const { t } = useTranslation('reconciliation');
  const formatBalance = useBalanceFormat();
  const { getParty } = useLineLabels();
  const title = t('lines.title', { day: formatRunDay(run) });

  /** The class of an amount: red when its pair is one that differs on an open line. */
  const markOf = (line: IBalanceDiscrepancy, field?: EDiscrepancyField): string | undefined => {
    const differs = field === undefined || line.mismatchedFields.includes(field);
    return cn(isOpenLine(line) && differs && styles.mismatch);
  };

  return (
    <Card className={styles.listCard}>
      <CardHead aside={t('lines.pairs')} title={title} />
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
              <GridRow
                key={line.id}
                className={styles.clickableRow}
                isSelected={line.id === selectedLineId}
                onClick={() => onSelect(line.id)}
              >
                <GridCell>
                  <button className={styles.rowButton} type="button">
                    {formatMonth(line.period.startDate)}
                  </button>
                </GridCell>
                <GridCell type="link">
                  <AccountLink account={line.account} period={line.period} />
                </GridCell>
                <GridCell title={line.party?.name}>{getParty(line)}</GridCell>
                <GridCell className={markOf(line, EDiscrepancyField.Debit)} type="number">
                  {formatAmount(line.storedDebit)}
                </GridCell>
                <GridCell className={markOf(line, EDiscrepancyField.Debit)} type="number">
                  {formatAmount(line.recomputedDebit)}
                </GridCell>
                <GridCell className={markOf(line, EDiscrepancyField.Credit)} type="number">
                  {formatAmount(line.storedCredit)}
                </GridCell>
                <GridCell className={markOf(line, EDiscrepancyField.Credit)} type="number">
                  {formatAmount(line.recomputedCredit)}
                </GridCell>
                <GridCell className={markOf(line, EDiscrepancyField.Closing)} type="number">
                  {formatBalance(line.storedClosing)}
                </GridCell>
                <GridCell className={markOf(line, EDiscrepancyField.Closing)} type="number">
                  {formatBalance(line.recomputedClosing)}
                </GridCell>
                <GridCell className={markOf(line)} type="number">
                  {formatAmount(line.difference)}
                </GridCell>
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
    </Card>
  );
};
