import { ELoginNotice } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

import { useLoginNotice, useSessionQuery } from '../hooks';

/**
 * Tells the user, on the page the login opened, why they are not working in their default
 * company. Renders nothing on any other visit, but for those who only have their profile: whoever
 * has no role at any company (FIN-01 UC 4.1, 5b) or resigned everywhere (5c) reads why on each one.
 */
export const LoginNotice = () => {
  const { t } = useTranslation('common');
  const notice = useLoginNotice();
  const { data: user } = useSessionQuery();

  if (user?.hasResigned) return <Callout title={t('auth.notice.resigned')} tone="warning" />;
  // From a backend that does not send `hasResigned` yet.
  if (notice?.code === ELoginNotice.Resigned) {
    return <Callout title={t('auth.notice.resigned')} tone="warning" />;
  }
  // While a temporary password is waiting to be changed, only the login says it, as in 5a.
  if (user?.activeCompany === null && (notice || !user.mustChangePassword)) {
    return <Callout title={t('auth.notice.noActiveRole')} tone="warning" />;
  }
  if (!notice) return null;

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
