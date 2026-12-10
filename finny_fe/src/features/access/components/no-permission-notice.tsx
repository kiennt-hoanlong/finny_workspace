import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { Callout } from '@mindra-ui';

/**
 * For the home page: the roles of the user at the working company open no screen of this
 * release (FIN-01 UC 4.1, 6b).
 */
export const NoPermissionNotice = () => {
  const { t } = useTranslation('common');
  const { data: user } = useSessionQuery();

  if (!user?.activeCompany || user.permissions.length > 0) return null;
  return (
    <Callout title={t('company.noScreens', { company: user.activeCompany.name })} tone="info" />
  );
};
