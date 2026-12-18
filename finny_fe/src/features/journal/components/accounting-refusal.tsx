import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { Callout } from '@mindra-ui';

/**
 * FIN-13 mục 2.1: who may not see the books is told why, in the page's place. Whoever holds the
 * administrator role gets the sentence of FIN-02 UC 4.1 4b. Every screen of the group shows it.
 */
export const AccountingRefusal = () => {
  const { t } = useTranslation(['journal', 'account']);
  const session = useSessionQuery().data;
  const title =
    session?.isAdministrator === true
      ? t('account:error.administrator')
      : t('journal:overview.forbidden', { company: session?.activeCompany?.name ?? '' });
  return <Callout title={title} tone="destructive" />;
};
