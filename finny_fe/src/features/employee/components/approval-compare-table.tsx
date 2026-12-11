import { useTranslation } from 'react-i18next';

import styles from './employee.module.css';

import type { IPayrollApproval } from '@finny/shared';

/** "Thông tin · Đang dùng · Đề nghị" (Figma 736:296659): the number in use masked, the new in full. */
export const ApprovalCompareTable = ({ approval }: { approval: IPayrollApproval }) => {
  const { t } = useTranslation('employee');
  const rows: [string, string, string][] = [
    [t('payroll.bank'), approval.current?.bank.name ?? '', approval.proposed?.bank.name ?? ''],
    [t('payroll.accountNo'), approval.current?.accountNo ?? '', approval.proposed?.accountNo ?? ''],
    [t('payroll.holder'), approval.current?.holder ?? '', approval.proposed?.holder ?? ''],
  ];
  return (
    <table className={`${styles.compare} mindra-text-sm-regular`}>
      <thead>
        <tr>
          <th scope="col">{t('approval.info')}</th>
          <th scope="col">{t('approval.current')}</th>
          <th scope="col">{t('approval.proposed')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, current, proposed]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{current}</td>
            <td>{proposed}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
