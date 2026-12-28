import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

/**
 * FIN-02 UC 4.1 4b: what tells whoever holds the administrator role that a catalogue of FIN-02 is
 * closed to them. `undefined` for everyone else: they read the common sentence.
 */
export const useCatalogRefusalTitle = (): string | undefined => {
  const { t } = useTranslation('account');
  const isAdministrator = useSessionQuery().data?.isAdministrator === true;
  return isAdministrator ? t('error.administrator') : undefined;
};
