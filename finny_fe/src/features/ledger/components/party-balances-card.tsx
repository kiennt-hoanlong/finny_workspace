import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatMonthRange } from '@/features/journal';
import { BookEmptyState } from '@/features/journal-book';
import { Card, cn, DataGrid } from '@mindra-ui';

import styles from './balances.module.css';
import { PartyBalancesHead, PartyBalancesTable } from './party-balances-table';

import type { EBooksVersion, IPartyBalances } from '@finny/shared';

/** The header row over the reason there is no row under it (Figma 745:26615). */
const EmptyPartyTable = ({ title, description }: { title: string; description?: string }) => (
  <>
    <div className={styles.tableScroll}>
      <DataGrid className={styles.table}>
        <PartyBalancesHead />
      </DataGrid>
    </div>
    <BookEmptyState description={description} icon="document" title={title} />
  </>
);

/**
 * The card while there is no table: no account chosen yet, or one that keeps no balance by party
 * (UC 4.8, 5b). It says what to choose.
 */
export const PartyBalancesPlaceholder = () => {
  const { t } = useTranslation('ledger');
  return (
    <Card className={styles.card}>
      <EmptyPartyTable
        description={t('partyBalances.emptyHint')}
        title={t('partyBalances.emptyTitle')}
      />
    </Card>
  );
};

interface IPartyBalancesCardProps {
  balances: IPartyBalances;
  /** The table is of the filters before the ones just chosen, whose table is loading. */
  isStale: boolean;
  version: EBooksVersion;
}

/** The card of the table: the account in its title, the periods and QT-35 in its note. */
export const PartyBalancesCard = ({ balances, isStale, version }: IPartyBalancesCardProps) => {
  const { t } = useTranslation('ledger');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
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
        <EmptyPartyTable title={t('balances.empty', { company })} />
      ) : (
        <div className={cn(styles.tableScroll, isStale && styles.stale)}>
          <PartyBalancesTable balances={balances} version={version} />
        </div>
      )}
    </Card>
  );
};
