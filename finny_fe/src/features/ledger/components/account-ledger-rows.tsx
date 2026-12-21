import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { journalEntryPath, TRACE_STATE, useBalanceFormat } from '@/features/journal';
import { formatBookAmount } from '@/features/journal-book';
import { cn, formatIsoAsVnDate, formatVnNumber, GridCell, GridRow } from '@mindra-ui';

import { getLedgerLinePath } from '../ledger-trace';
import styles from './account-ledger.module.css';
import balanceStyles from './balances.module.css';

import type { IAccountLedger, ILedgerLine } from '@finny/shared';

import type { ILedgerTraceContext } from '../ledger-trace';
import type { TPartnerCodeMode } from '../search-params';

interface ILedgerLineRowProps {
  line: ILedgerLine;
  context: ILedgerTraceContext;
  partnerCode: TPartnerCodeMode;
  /** The row a trace brought the reader to (UC 4.9 bước 3). */
  isHighlighted: boolean;
}

/**
 * One line of a ledger. The whole row leads on (design 4.9-02): to "Sổ chi tiết" of its partner on
 * "Sổ cái", else to its entry; "số bút toán · số chứng từ" always opens the entry.
 */
export const LedgerLineRow = ({
  line,
  context,
  partnerCode,
  isHighlighted,
}: ILedgerLineRowProps) => {
  const { t } = useTranslation('ledger');
  const formatBalance = useBalanceFormat();
  const { entry, partner } = line;
  const entryPath = journalEntryPath(entry.id, line.id);
  const rowPath = getLedgerLinePath(line, context);
  const description = line.payrollMasked ? t('payrollMasked') : (line.description ?? '');
  // "Mã lúc ghi sổ" (design 4.9-03): a line posted under another code says so before its text.
  const postedCode =
    partnerCode === 'posted' && partner && partner.postedCode !== partner.code
      ? partner.postedCode
      : null;
  const text = postedCode ? t('ledger.postedCode', { code: postedCode, description }) : description;

  return (
    <GridRow
      aria-current={isHighlighted ? 'true' : undefined}
      className={cn(styles.traceRow, isHighlighted && styles.highlight)}
    >
      <GridCell>{formatIsoAsVnDate(line.postingDate)}</GridCell>
      <GridCell className={balanceStyles.wrap}>
        <Link className={styles.entryLink} state={TRACE_STATE} to={entryPath}>
          {entry.documentNumber
            ? t('ledger.entry', { entry: entry.entryNumber, document: entry.documentNumber })
            : entry.entryNumber}
        </Link>
      </GridCell>
      <GridCell title={text}>
        <Link
          className={styles.rowTarget}
          state={TRACE_STATE}
          to={rowPath}
          // The entry link above already leads there: one link to read, not two.
          {...(rowPath === entryPath ? { 'aria-hidden': true, tabIndex: -1 } : {})}
        >
          {text}
        </Link>
      </GridCell>
      <GridCell className={balanceStyles.wrap}>{line.contraAccountText}</GridCell>
      <GridCell type="number">{formatBookAmount(line.debit)}</GridCell>
      <GridCell type="number">{formatBookAmount(line.credit)}</GridCell>
      <GridCell type="number">{line.balance ? formatBalance(line.balance) : null}</GridCell>
    </GridRow>
  );
};

/** In place of the lines: none in the days (UC 4.7, 3a), or none the search keeps. */
export const LedgerNoLinesRow = ({ ledger }: { ledger: IAccountLedger }) => {
  const { t } = useTranslation('ledger');
  return (
    <GridRow>
      <GridCell />
      <GridCell />
      <GridCell className={cn(balanceStyles.wrap, styles.muted)}>
        {ledger.lineCount === 0 ? t('ledger.noLines') : t('ledger.noMatch')}
      </GridCell>
      <GridCell />
      <GridCell />
      <GridCell />
      <GridCell />
    </GridRow>
  );
};

/**
 * "Cộng phát sinh", then the closing balance (design 4.9-02). Both are of the whole ledger,
 * whatever the search hides; a total of 0 still reads 0.
 */
export const LedgerSummaryRows = ({ ledger }: { ledger: IAccountLedger }) => {
  const { t } = useTranslation('ledger');
  const formatBalance = useBalanceFormat();
  const { range, closingBalance } = ledger;

  return (
    <>
      <GridRow>
        <GridCell />
        <GridCell />
        <GridCell>{t('ledger.totals')}</GridCell>
        <GridCell />
        <GridCell type="total">{formatVnNumber(ledger.totalDebit, 0)}</GridCell>
        <GridCell type="total">{formatVnNumber(ledger.totalCredit, 0)}</GridCell>
        <GridCell type="total" />
      </GridRow>
      <GridRow>
        <GridCell />
        <GridCell />
        <GridCell className={balanceStyles.wrap}>
          {range.endsPeriod
            ? t('ledger.closing')
            : t('ledger.balanceUntil', { day: formatIsoAsVnDate(range.to) })}
        </GridCell>
        <GridCell />
        <GridCell type="total" />
        <GridCell type="total" />
        <GridCell type="total">{closingBalance ? formatBalance(closingBalance) : null}</GridCell>
      </GridRow>
    </>
  );
};
