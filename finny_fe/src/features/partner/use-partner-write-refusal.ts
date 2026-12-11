import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

/**
 * The title of the refusal a page that changes the directory shows to a user without the cell it
 * needs (FIN-01 NFR 11; the server logs it). A user who holds the Quản trị role has no write of
 * FIN-03, whatever other role they hold, and is told so in the words of UC 4.2 1a; for anyone else
 * there is none, and the page gives the common refusal.
 */
export const usePartnerWriteRefusalTitle = (): string | undefined => {
  const { t } = useTranslation('partner');
  const isAdministrator = useSessionQuery().data?.isAdministrator === true;

  return isAdministrator ? t('form.administratorRefused') : undefined;
};
