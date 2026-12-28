import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

import { useCatalogRefusalTitle } from './use-catalog-refusal-title';

/**
 * FIN-02 UC 4.1 4b: in the place of what the server refuses to read on a page already open, with its
 * own sentence for whoever holds the administrator role.
 */
export const AccountingRefusal = () => {
  const { t } = useTranslation('account');
  const title = useCatalogRefusalTitle();
  return <Callout title={title ?? t('error.forbidden')} tone="destructive" />;
};
