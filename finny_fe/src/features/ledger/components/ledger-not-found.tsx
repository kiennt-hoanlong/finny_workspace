import { useTranslation } from 'react-i18next';

import { BookEmptyState } from '@/features/journal-book';
import { Card } from '@mindra-ui';

import styles from './balances.module.css';

/** What the address asked for besides the account: the backend does not say which is missing. */
export type TLedgerAskedFor = 'account' | 'party' | 'employee' | 'cashSource' | 'filter';

const TEXT_KEYS = {
  account: { title: 'ledger.notFoundTitle', hint: 'ledger.notFoundHint' },
  party: { title: 'ledger.partyNotFoundTitle', hint: 'ledger.partyNotFoundHint' },
  employee: { title: 'ledger.employeeNotFoundTitle', hint: 'ledger.employeeNotFoundHint' },
  cashSource: { title: 'ledger.cashSourceNotFoundTitle', hint: 'ledger.cashSourceNotFoundHint' },
  filter: { title: 'ledger.filterNotFoundTitle', hint: 'ledger.filterNotFoundHint' },
} as const satisfies Record<TLedgerAskedFor, { title: string; hint: string }>;

interface ILedgerNotFoundProps {
  askedFor?: TLedgerAskedFor;
}

/** The address names an account, or something to narrow it by, the working company does not have. */
export const LedgerNotFound = ({ askedFor = 'account' }: ILedgerNotFoundProps) => {
  const { t } = useTranslation('ledger');
  const { title, hint } = TEXT_KEYS[askedFor];
  return (
    <Card className={styles.card}>
      <BookEmptyState description={t(hint)} icon="search" title={t(title)} />
    </Card>
  );
};
