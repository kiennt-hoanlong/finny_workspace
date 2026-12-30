import { EBooksVersion } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { MisaStandingHeaderCells } from '@/features/journal-book';
import {
  cn,
  DataGrid,
  formatIsoAsVnDate,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import {
  hasBalances,
  hasForeignColumns,
  LedgerBlankCells,
  LedgerLineRow,
  LedgerNoLinesRow,
  LedgerStandingCells,
  LedgerSummaryRows,
} from './account-ledger-rows';
import styles from './account-ledger.module.css';
import balanceStyles from './balances.module.css';
import { LedgerOpeningCell } from './ledger-opening-cell';

import type { IAccountLedger } from '@finny/shared';

import type { ILedgerTraceContext } from '../ledger-trace';
import type { TPartnerCodeMode } from '../search-params';

interface IAccountLedgerTableProps {
  ledger: IAccountLedger;
  context: ILedgerTraceContext;
  partnerCode: TPartnerCodeMode;
  /** The id of the line to bring out, from the address. */
  highlightedLineId: string | null;
}

/**
 * The seven columns of a ledger (Mẫu S03b-DN, design 4.9-02): the balance before the days, every
 * line with the balance after it, "Cộng phát sinh", then the balance at the end. A balance before
 * or after days that are not whole periods is named by its last day (design 4.7, D3). An account
 * that tracks a foreign currency adds three, which no design draws (UC 4.7 bước 6), and the MISA
 * version two at the end, as wide as those of the general journal (bước 14). A ledger without
 * balances has neither their column nor their rows (4a).
 */
export const AccountLedgerTable = ({
  ledger,
  context,
  partnerCode,
  highlightedLineId,
}: IAccountLedgerTableProps) => {
  const { t } = useTranslation('ledger');
  const { range } = ledger;
  const hasForeign = hasForeignColumns(ledger);
  const hasBalance = hasBalances(ledger);
  // Told by the filter, not by the lines: a ledger without any has the columns too.
  const { version } = context;
  const isMisa = version === EBooksVersion.Misa;

  return (
    <DataGrid
      className={cn(
        balanceStyles.table,
        styles.table,
        hasForeign && styles.foreignTable,
        isMisa && styles.misaTable,
      )}
    >
      <colgroup>
        <col className={styles.dateColumn} />
        <col className={styles.entryColumn} />
        <col />
        <col className={styles.contraColumn} />
        {hasForeign ? (
          <>
            <col className={styles.currencyColumn} />
            <col className={styles.amountColumn} />
            <col className={styles.rateColumn} />
          </>
        ) : null}
        <col className={styles.amountColumn} />
        <col className={styles.amountColumn} />
        {hasBalance ? <col className={styles.balanceColumn} /> : null}
      </colgroup>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('ledger.column.postingDate')}</GridHeaderCell>
          <GridHeaderCell>{t('ledger.column.entry')}</GridHeaderCell>
          <GridHeaderCell>{t('ledger.column.description')}</GridHeaderCell>
          <GridHeaderCell>{t('ledger.column.contraAccount')}</GridHeaderCell>
          {hasForeign ? (
            <>
              <GridHeaderCell>{t('ledger.column.currency')}</GridHeaderCell>
              <GridHeaderCell type="number">{t('ledger.column.foreignAmount')}</GridHeaderCell>
              <GridHeaderCell type="number">{t('ledger.column.rate')}</GridHeaderCell>
            </>
          ) : null}
          <GridHeaderCell type="number">{t('ledger.column.debit')}</GridHeaderCell>
          <GridHeaderCell type="number">{t('ledger.column.credit')}</GridHeaderCell>
          {hasBalance ? (
            <GridHeaderCell type="number">{t('ledger.column.balance')}</GridHeaderCell>
          ) : null}
          {isMisa ? <MisaStandingHeaderCells /> : null}
        </GridRow>
      </GridHead>
      <GridBody>
        {hasBalance ? (
          <GridRow>
            <GridCell />
            <GridCell />
            <GridCell className={balanceStyles.wrap}>
              {range.startsPeriod || !range.previousRange
                ? t('ledger.opening')
                : t('ledger.balanceUntil', { day: formatIsoAsVnDate(range.previousRange.to) })}
            </GridCell>
            <LedgerBlankCells ledger={ledger} />
            <GridCell />
            <GridCell />
            <LedgerOpeningCell context={context} ledger={ledger} />
            <LedgerStandingCells version={version} />
          </GridRow>
        ) : null}
        {ledger.lines.length === 0 ? <LedgerNoLinesRow ledger={ledger} version={version} /> : null}
        {ledger.lines.map((line) => (
          <LedgerLineRow
            key={line.id}
            context={context}
            hasBalance={hasBalance}
            hasForeign={hasForeign}
            isHighlighted={line.id === highlightedLineId}
            line={line}
            partnerCode={partnerCode}
          />
        ))}
        <LedgerSummaryRows ledger={ledger} version={version} />
      </GridBody>
    </DataGrid>
  );
};
