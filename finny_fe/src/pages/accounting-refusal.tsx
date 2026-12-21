import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { Callout } from '@mindra-ui';

/**
 * FIN-02 UC 4.1 4b: the refusal of a catalogue of FIN-02, with its own sentence for whoever holds
 * the administrator role.
 */
export const AccountingRefusal = () => {
  const { t } = useTranslation('account');
  const isAdministrator = useSessionQuery().data?.isAdministrator === true;
  return (
    <Callout
      title={isAdministrator ? t('error.administrator') : t('error.forbidden')}
      tone="destructive"
    />
  );
};
