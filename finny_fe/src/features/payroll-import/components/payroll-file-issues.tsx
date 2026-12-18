import { useTranslation } from 'react-i18next';

import { composeFileIssueParams } from '../format';
import styles from './payroll-file-issues.module.css';

import type { IPayrollFileIssue } from '@finny/shared';

/**
 * Everything wrong with a payroll file that was refused, in the order the backend lists it, each
 * with its row of the file (UC 4.16, 2a to 2k). Long lists scroll inside the dialog.
 */
export const PayrollFileIssues = ({ issues }: { issues: IPayrollFileIssue[] }) => {
  const { t } = useTranslation('payrollImport');
  if (issues.length === 0) return null;

  return (
    <ul className={styles.list}>
      {issues.map((issue) => (
        <li key={[issue.lineNo, issue.code, issue.field].join('-')}>
          {t(`fileIssue.${issue.code}`, composeFileIssueParams(issue))}
        </li>
      ))}
    </ul>
  );
};
