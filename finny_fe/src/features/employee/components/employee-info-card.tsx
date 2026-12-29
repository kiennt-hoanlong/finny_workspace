import { useTranslation } from 'react-i18next';

import { Card, CardHeader, CardTitle, cn, formatIsoAsVnDate } from '@mindra-ui';

import styles from './employee.module.css';

import type { IEmployeeDetail } from '@finny/shared';

/** "Thông tin nhân viên" (Figma 736:295904). */
export const EmployeeInfoCard = ({ employee }: { employee: IEmployeeDetail }) => {
  const { t } = useTranslation('employee');
  const day = (value: string | null): string => (value ? formatIsoAsVnDate(value) : '');
  const pairs: [string, string][] = [
    [t('info.company'), employee.companyName],
    [t('info.user'), employee.user?.email ?? ''],
    [t('info.phone'), employee.user?.phone ?? ''],
    [t('info.department'), employee.department.name],
    [t('info.jobTitle'), employee.jobTitle ?? ''],
    [
      t('info.manager'),
      employee.manager ? `${employee.manager.code} ${employee.manager.name}` : '',
    ],
    [t('info.hireDate'), day(employee.hireDate)],
    ...(employee.resignationDate
      ? [[t('info.resignationDate'), day(employee.resignationDate)] as [string, string]]
      : []),
    ...(employee.rehireDate
      ? [[t('info.rehireDate'), day(employee.rehireDate)] as [string, string]]
      : []),
  ];
  return (
    <Card className={styles.card}>
      <CardHeader className={styles.cardHeader}>
        <CardTitle>{t('info.title')}</CardTitle>
      </CardHeader>
      <div className={styles.cardBody}>
        <dl className={cn(styles.pairs, 'mindra-text-sm-regular')}>
          {pairs.map(([label, value]) => (
            <div key={label} className={styles.pair}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
};
