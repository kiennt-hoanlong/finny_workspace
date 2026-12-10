import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey, hasErrorCode } from '@/lib';
import { Callout } from '@mindra-ui';

import { useSessionQuery } from '../hooks';
import { useCompanySwitchError } from '../use-working-company';

/**
 * Above the page: why the last change of the working company was refused (FIN-01 UC 4.3, 3a),
 * and that the working company is inactive, so nothing in it can be written (3c).
 */
export const WorkingCompanyNotice = () => {
  const { t } = useTranslation('common');
  const { data: user } = useSessionQuery();
  const switchError = useCompanySwitchError();
  const company = user?.activeCompany ?? null;

  const isRoleGone =
    switchError !== null && hasErrorCode(switchError, EApiErrorCode.NoRoleAtCompany);
  const switchErrorTitle = isRoleGone ? t('company.noRole') : t(getErrorTextKey(switchError));

  return (
    <>
      {switchError ? <Callout title={switchErrorTitle} tone="destructive" /> : null}
      {company && !company.isActive ? (
        <Callout title={t('company.inactiveNotice', { company: company.name })} tone="warning" />
      ) : null}
    </>
  );
};
