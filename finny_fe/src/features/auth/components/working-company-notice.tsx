import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey, hasErrorCode } from '@/lib';
import { Callout } from '@mindra-ui';

import { useSessionQuery } from '../hooks';
import { useCompanySwitchError } from '../use-working-company';

/**
 * Above the page: why the last change of the working company was refused (FIN-01 UC 4.3, 3a),
 * and that the working company is inactive, so nothing in it can be written (3c). Nothing for
 * someone who resigned everywhere: `LoginNotice` alone says why (UC 4.1, 5c, issue #121), and the
 * refused change, kept with the mutation, would otherwise outlive the page it was asked on.
 */
export const WorkingCompanyNotice = () => {
  const { t } = useTranslation('common');
  const { data: user } = useSessionQuery();
  const switchError = useCompanySwitchError();
  if (user?.hasResigned) return null;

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
