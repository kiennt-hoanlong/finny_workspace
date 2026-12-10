import { useTranslation } from 'react-i18next';

import { Callout, formatIsoAsVnDate } from '@mindra-ui';

import styles from './user.module.css';

import type { IUserDetail } from '@finny/shared';

/**
 * FIN-01 UC 4.5, M1a inside the unlock dialog (Figma 739:89906): the owner has resigned, with
 * the employee records that say so, one to a line.
 */
export const UnlockRefusal = ({ user }: { user: IUserDetail }) => {
  const { t } = useTranslation('user');

  return (
    <Callout className={styles.wrapCallout} title={t('unlock.resigned')} tone="destructive">
      {user.resignations.map(({ employeeCode, companyName, resignationDate }) => (
        <span key={`${employeeCode}-${companyName}`} className={styles.line}>
          {t('unlock.resignation', {
            code: employeeCode,
            company: companyName,
            date: formatIsoAsVnDate(resignationDate),
          })}
        </span>
      ))}
    </Callout>
  );
};
