import { EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

/**
 * FIN-13 mục 2.1: what tells a user that a page of the books is closed to them, by the cell it
 * needs. Whoever holds the administrator role gets the sentence of FIN-02 UC 4.1 4b. A page that
 * needs View names the company (UC 4.7 1a); for one that needs another cell, `undefined`: the
 * common sentence.
 */
export const useBooksRefusalTitle = (action: EPermissionAction): string | undefined => {
  const { t } = useTranslation(['journal', 'account']);
  const session = useSessionQuery().data;
  if (session?.isAdministrator === true) return t('account:error.administrator');
  if (action !== EPermissionAction.View) return undefined;
  return t('journal:overview.forbidden', { company: session?.activeCompany?.name ?? '' });
};
