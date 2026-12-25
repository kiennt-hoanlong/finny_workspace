import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { Callout } from '@mindra-ui';

/** The View cells of the catalogs: accounts (FIN-02) and partners (FIN-03). */
const CATALOG_VIEWS: readonly string[] = [
  composePermissionCode(EAuditModule.Fin02, EPermissionAction.View),
  composePermissionCode(EAuditModule.Fin03, EPermissionAction.View),
];

/**
 * For the home page (FIN-01 UC 4.1, 6b): the roles of the user at the working company open no
 * screen of this release, or only let them view the catalogs.
 */
export const NoPermissionNotice = () => {
  const { t } = useTranslation('common');
  const { data: user } = useSessionQuery();

  if (!user?.activeCompany) return null;
  if (user.permissions.length === 0) {
    return (
      <Callout title={t('company.noScreens', { company: user.activeCompany.name })} tone="info" />
    );
  }
  if (user.permissions.every((code) => CATALOG_VIEWS.includes(code))) {
    return <Callout title={t('company.catalogsOnly')} tone="info" />;
  }
  return null;
};
