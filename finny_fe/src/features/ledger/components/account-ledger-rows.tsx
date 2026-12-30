import { EBooksVersion } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { formatForeignAmount, formatRate, useBalanceFormat } from '@/features/journal';
import { formatBookAmount, MisaStandingCells } from '@/features/journal-book';
import { cn, formatIsoAsVnDate, formatVnNumber, GridCell, GridRow } from '@mindra-ui';

import { getLedgerEntryPath, getLedgerLinePath, getLedgerRowState } from '../ledger-trace';
import styles from './account-ledger.module.css';
import balanceStyles from './balances.module.css';

import type { IAccountLedger, ILedgerLine, IMisaEntryStanding } from '@finny/shared';

import type { ILedgerTraceContext } from '../ledger-trace';
import type { TPartnerCodeMode } from '../search-params';

/** "Loại tiền", "Số tiền nguyên tệ", "Tỷ giá". */
const FOREIGN_COLUMN_COUNT = 3;

/** The account tracks a foreign currency: its ledger has the columns of one (UC 4.7 bước 6). */
export const hasForeignColumns = ({ account }: IAccountLedger): boolean =>
  account.tracksForeignCurrency;

/**
 * A ledger by department, project or expense item only has movements (UC 4.7, 4a): no column and no
 * row of a balance.
 */
export const hasBalances = ({ openingBalance }: IAccountLedger): boolean => openingBalance !== null;

/** "Tài khoản đối ứng" to the last column before the amounts, on a row that is no line. */
export const LedgerBlankCells = ({ ledger }: { ledger: IAccountLedger }) => (
  <GridCell colSpan={hasForeignColumns(ledger) ? 1 + FOREIGN_COLUMN_COUNT : 1} />
);

interface ILedgerStandingCellsProps {
  version: EBooksVersion;
  /** Of the entry the row is a line of; left out on a row that is no line. */
  standing?: IMisaEntryStanding | null;
}

/** "Trạng thái" and "Nhãn", the last two columns of the MISA version (UC 4.7 bước 14). */
export const LedgerStandingCells = ({ version, standing = null }: ILedgerStandingCellsProps) =>
  version === EBooksVersion.Misa ? <MisaStandingCells standing={standing} /> : null;

/** Blank on a line in dong, and its rate on a line the currency only revalues. */
const LedgerForeignCells = ({ foreign }: Pick<ILedgerLine, 'foreign'>) => (
  <>
    <GridCell>{foreign?.currencyCode}</GridCell>
    <GridCell type="number">{foreign ? formatForeignAmount(foreign.amount) : null}</GridCell>
    <GridCell type="number">
      {foreign?.exchangeRate ? formatRate(foreign.exchangeRate) : null}
    </GridCell>
  </>
);

interface ILedgerLineRowProps {
  line: ILedgerLine;
  context: ILedgerTraceContext;
  partnerCode: TPartnerCodeMode;
  /** Whether the ledger has the columns of a foreign currency, and that of the balance. */
  hasForeign: boolean;
  hasBalance: boolean;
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
  hasForeign,
  hasBalance,
  isHighlighted,
}: ILedgerLineRowProps) => {
  const { t } = useTranslation('ledger');
  const formatBalance = useBalanceFormat();
  const { entry, partner } = line;
  const entryPath = getLedgerEntryPath(line);
  const rowPath = getLedgerLinePath(line, context);
  const state = getLedgerRowState(line, context);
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
        <Link className={styles.entryLink} state={state} to={entryPath}>
          {entry.documentNumber
            ? t('ledger.entry', { entry: entry.entryNumber, document: entry.documentNumber })
            : entry.entryNumber}
        </Link>
      </GridCell>
      <GridCell title={text}>
        <Link
          className={styles.rowTarget}
          state={state}
          to={rowPath}
          // The entry link above already leads there: one link to read, not two.
          {...(rowPath === entryPath ? { 'aria-hidden': true, tabIndex: -1 } : {})}
        >
          {text}
        </Link>
      </GridCell>
      <GridCell className={balanceStyles.wrap}>{line.contraAccountText}</GridCell>
      {hasForeign ? <LedgerForeignCells foreign={line.foreign} /> : null}
      <GridCell type="number">{formatBookAmount(line.debit)}</GridCell>
      <GridCell type="number">{formatBookAmount(line.credit)}</GridCell>
      {hasBalance ? (
        <GridCell type="number">{line.balance ? formatBalance(line.balance) : null}</GridCell>
      ) : null}
      <LedgerStandingCells standing={line.misa} version={context.version} />
    </GridRow>
  );
};

interface ILedgerPlainRowProps {
  ledger: IAccountLedger;
  version: EBooksVersion;
}

/** In place of the lines: none in the days (UC 4.7, 3a), or none the search keeps. */
export const LedgerNoLinesRow = ({ ledger, version }: ILedgerPlainRowProps) => {
  const { t } = useTranslation('ledger');
  return (
    <GridRow>
      <GridCell />
      <GridCell />
      <GridCell className={cn(balanceStyles.wrap, styles.muted)}>
        {ledger.lineCount === 0 ? t('ledger.noLines') : t('common:list.noMatch')}
      </GridCell>
      <LedgerBlankCells ledger={ledger} />
      <GridCell />
      <GridCell />
      {hasBalances(ledger) ? <GridCell /> : null}
      <LedgerStandingCells version={version} />
    </GridRow>
  );
};

/**
 * "Cộng phát sinh", then the closing balance (design 4.9-02) when the ledger has balances. Both are
 * of the whole ledger, whatever the search hides; a total of 0 still reads 0.
 */
export const LedgerSummaryRows = ({ ledger, version }: ILedgerPlainRowProps) => {
  const { t } = useTranslation('ledger');
  const formatBalance = useBalanceFormat();
  const { range, closingBalance } = ledger;

  return (
    <>
      <GridRow>
        <GridCell />
        <GridCell />
        <GridCell>{t('ledger.totals')}</GridCell>
        <LedgerBlankCells ledger={ledger} />
        <GridCell type="total">{formatVnNumber(ledger.totalDebit, 0)}</GridCell>
        <GridCell type="total">{formatVnNumber(ledger.totalCredit, 0)}</GridCell>
        {closingBalance ? <GridCell type="total" /> : null}
        <LedgerStandingCells version={version} />
      </GridRow>
      {closingBalance ? (
        <GridRow>
          <GridCell />
          <GridCell />
          <GridCell className={balanceStyles.wrap}>
            {range.endsPeriod
              ? t('ledger.closing')
              : t('ledger.balanceUntil', { day: formatIsoAsVnDate(range.to) })}
          </GridCell>
          <LedgerBlankCells ledger={ledger} />
          <GridCell type="total" />
          <GridCell type="total" />
          <GridCell type="total">{formatBalance(closingBalance)}</GridCell>
          <LedgerStandingCells version={version} />
        </GridRow>
      ) : null}
    </>
  );
};
