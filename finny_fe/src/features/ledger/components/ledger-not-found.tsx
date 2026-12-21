import { useTranslation } from 'react-i18next';

import { BookEmptyState } from '@/features/journal-book';
import { Card } from '@mindra-ui';

import styles from './balances.module.css';

interface ILedgerNotFoundProps {
  /** A partner was asked for too: the backend does not say which of the two is missing. */
  hasPartner?: boolean;
}

/** The address names an account, or a partner, the working company does not have. */
export const LedgerNotFound = ({ hasPartner = false }: ILedgerNotFoundProps) => {
  const { t } = useTranslation('ledger');
  return (
    <Card className={styles.card}>
      <BookEmptyState
        description={t(hasPartner ? 'ledger.partyNotFoundHint' : 'ledger.notFoundHint')}
        icon="search"
        title={t(hasPartner ? 'ledger.partyNotFoundTitle' : 'ledger.notFoundTitle')}
      />
    </Card>
  );
};
