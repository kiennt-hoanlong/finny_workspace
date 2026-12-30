import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { generalLedgerPath, partyBalancesPath, TRACE_STATE } from '@/features/journal';
import { formatBookAmount } from '@/features/journal-book';
import {
  DataGrid,
  GridBody,
  GridCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridRow,
  GridTreeCell,
} from '@mindra-ui';

import { BALANCE_COLUMNS, getTraceDays } from '../balance-trace';
import { getTrialBalanceLines } from '../trial-balance-lines';
import styles from './balances.module.css';
import { FigureCell } from './figure-cell';

import type { EBooksVersion, ITrialBalance } from '@finny/shared';

import type { TBalanceColumn } from '../balance-trace';
import type { IPeriodRange } from '../search-params';

interface ITrialBalanceTableProps {
  balance: ITrialBalance;
  /** The periods on screen: "Xem theo đối tượng" opens the other table on them. */
  range: IPeriodRange;
  /** The version of the books on screen, which every link leads on in (UC 4.8 bước 1). */
  version: EBooksVersion;
}

/**
 * "Bảng cân đối số phát sinh" (UC 4.8 bước 2 to 4; Figma 736:337366): the accounts as a tree that
 * starts closed, six figures a row, each a link to the ledger whose lines add up to it, and the
 * server's "Tổng cộng". A figure of 0 leaves its cell empty.
 */
export const TrialBalanceTable = ({ balance, range, version }: ITrialBalanceTableProps) => {
  const { t } = useTranslation('ledger');
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set());

  const toggle = (id: string): void =>
    setOpenIds((previous) => {
      const next = new Set(previous);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const getLedgerPath = (accountId: string, column: TBalanceColumn): string | null => {
    const days = getTraceDays(balance.range, column);
    return days
      ? generalLedgerPath({ account: accountId, from: days.from, to: days.to, version })
      : null;
  };

  return (
    <DataGrid className={styles.table}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.accountColumn}>{t('column.account')}</GridHeaderCell>
          {BALANCE_COLUMNS.map((column) => (
            <GridHeaderCell key={column} type="number">
              {t(`column.${column}`)}
            </GridHeaderCell>
          ))}
          <GridHeaderCell aria-label={t('trialBalance.byParty')} className={styles.linkColumn} />
        </GridRow>
      </GridHead>
      <GridBody>
        {getTrialBalanceLines(balance.rows, openIds).map(({ row, kind, depth }) => (
          <GridRow key={row.account.id}>
            <GridTreeCell
              kind={kind}
              level={depth}
              onToggle={() => toggle(row.account.id)}
              toggleLabel={t('trialBalance.toggle', { account: row.account.code })}
            >
              <span title={row.account.name}>{row.account.code}</span>
            </GridTreeCell>
            {BALANCE_COLUMNS.map((column) => (
              <FigureCell
                key={column}
                amount={row[column]}
                to={getLedgerPath(row.account.id, column)}
              />
            ))}
            <GridCell>
              {row.tracksParty ? (
                <Link
                  className={styles.rowLink}
                  state={TRACE_STATE}
                  to={partyBalancesPath({
                    account: row.account.id,
                    fromPeriod: range.from.id,
                    toPeriod: range.to.id,
                    version,
                  })}
                >
                  {t('trialBalance.byParty')}
                </Link>
              ) : null}
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
      <GridFoot>
        <GridRow>
          <GridCell>{t('total')}</GridCell>
          {BALANCE_COLUMNS.map((column) => (
            <GridCell key={column} type="number">
              {formatBookAmount(balance.total[column])}
            </GridCell>
          ))}
          <GridCell />
        </GridRow>
      </GridFoot>
    </DataGrid>
  );
};
