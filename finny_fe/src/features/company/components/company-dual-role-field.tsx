import { useTranslation } from 'react-i18next';

import { Checkbox, cn } from '@mindra-ui';

import styles from './company.module.css';

import type { ComponentProps } from 'react';

/**
 * The mark "Được kiêm nhiệm" and what it allows (FIN-01 QT-36), across both columns of the
 * company dialogs.
 */
export const CompanyDualRoleField = ({ inputProps }: { inputProps: ComponentProps<'input'> }) => {
  const { t } = useTranslation('company');

  return (
    <div className={cn(styles.checkField, styles.wide)}>
      <Checkbox aria-describedby="company-dual-role-hint" id="company-dual-role" {...inputProps} />
      <label className="mindra-text-sm-medium" htmlFor="company-dual-role">
        {t('form.dualRole')}
      </label>
      <p className={cn(styles.checkHint, 'mindra-text-xs-regular')} id="company-dual-role-hint">
        {t('form.dualRoleHint')}
      </p>
    </div>
  );
};
