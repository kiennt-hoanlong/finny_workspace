import { ECompanyStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getCompanyShortName } from '@/features/auth';
import { Callout, cn } from '@mindra-ui';

import { canActOnCompany } from '../format';
import styles from './company.module.css';

import type { ICompanyDetail } from '@finny/shared';

/**
 * The lines between the title and the tabs of the company page: why an inactive company cannot
 * be edited (Figma 823:12350), the missing chief accountant (step 6, Figma 822:12286, QT-38), and
 * for a viewer who may change nothing, who may (Figma 823:13603).
 */
export const CompanyNotices = ({ company }: { company: ICompanyDetail }) => {
  const { t } = useTranslation('company');
  const isInactive = company.status === ECompanyStatus.Inactive;

  return (
    <>
      {canActOnCompany(company) ? null : (
        <p className={cn(styles.cardNote, 'mindra-text-sm-regular')}>{t('detail.viewOnly')}</p>
      )}
      {isInactive ? (
        <Callout title={t('detail.inactiveTitle')} tone="info">
          {t('detail.inactiveBody', { name: getCompanyShortName(company) })}
        </Callout>
      ) : null}
      {!isInactive && !company.chiefAccountant ? (
        <Callout title={t('detail.noChiefAccountant')} tone="warning">
          {t('detail.noChiefAccountantHint')}
        </Callout>
      ) : null}
    </>
  );
};
