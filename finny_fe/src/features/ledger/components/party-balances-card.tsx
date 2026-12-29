import { useTranslation } from 'react-i18next';

import { BookEmptyState } from '@/features/journal-book';
import { Card, cn, DataGrid } from '@mindra-ui';

import { formatMonthRange } from '../balance-trace';
import styles from './balances.module.css';
import { PartyBalancesHead, PartyBalancesTable } from './party-balances-table';

import type { EBooksVersion, IPartyBalances } from '@finny/shared';

/** The header row over the empty state: what to choose to get a table (Figma 745:26615). */
const EmptyPartyTable = () => {
  const { t } = useTranslation('ledger');
  return (
    <>
      <div className={styles.tableScroll}>
        <DataGrid className={styles.table}>
          <PartyBalancesHead />
        </DataGrid>
      </div>
      <BookEmptyState
        description={t('partyBalances.emptyHint')}
        icon="document"
        title={t('partyBalances.emptyTitle')}
      />
    </>
  );
};

/**
 * The card while there is no table: no account chosen yet, or one that keeps no balance by party
 * (UC 4.8, 5b).
 */
export const PartyBalancesPlaceholder = () => (
  <Card className={styles.card}>
    <EmptyPartyTable />
  </Card>
);

interface IPartyBalancesCardProps {
  balances: IPartyBalances;
  /** The table is of the filters before the ones just chosen, whose table is loading. */
  isStale: boolean;
  version: EBooksVersion;
}

/** The card of the table: the account in its title, the periods and QT-35 in its note. */
export const PartyBalancesCard = ({ balances, isStale, version }: IPartyBalancesCardProps) => {
  const { t } = useTranslation('ledger');
  const { account, range, rows } = balances;

  return (
    <Card aria-busy={isStale} className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-sm-semibold')}>
          {t('partyBalances.cardTitle', { account: account.code })}
        </h2>
        <p className={cn(styles.cardNote, 'mindra-text-xs-regular')}>
          {t('partyBalances.note', {
            account: account.code,
            period: formatMonthRange(range.from, range.to),
          })}
        </p>
      </div>
      {rows.length === 0 ? (
        <EmptyPartyTable />
      ) : (
        <div className={cn(styles.tableScroll, isStale && styles.stale)}>
          <PartyBalancesTable balances={balances} version={version} />
        </div>
      )}
    </Card>
  );
};
