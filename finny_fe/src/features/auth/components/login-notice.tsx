import { ELoginNotice } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

import { useLoginNotice, useSessionQuery } from '../hooks';

/**
 * Tells the user, on the page the login opened, why they are not working in their default
 * company. Renders nothing on any other visit.
 */
export const LoginNotice = () => {
  const { t } = useTranslation('common');
  const notice = useLoginNotice();
  const { data: user } = useSessionQuery();

  if (!notice) return null;
  if (notice.code === ELoginNotice.NoActiveRole) {
    return <Callout title={t('auth.notice.noActiveRole')} tone="warning" />;
  }
  if (notice.code === ELoginNotice.Resigned) {
    return <Callout title={t('auth.notice.resigned')} tone="warning" />;
  }

  const defaultCompany = notice.defaultCompanyName;
  const activeCompany = user?.activeCompany?.name;
  // Both remaining messages name the two companies.
  if (!defaultCompany || !activeCompany) return null;
  if (notice.code === ELoginNotice.DefaultCompanyInactive) {
    return (
      <Callout
        title={t('auth.notice.defaultCompanyInactive', { defaultCompany, activeCompany })}
        tone="warning"
      />
    );
  }
  if (notice.code === ELoginNotice.NoRoleAtDefaultCompany) {
    return (
      <Callout
        title={t('auth.notice.noRoleAtDefaultCompany', { defaultCompany, activeCompany })}
        tone="warning"
      />
    );
  }
  return null;
};
