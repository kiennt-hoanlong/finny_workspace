import { usePayrollFileIssueText } from '../use-payroll-file-issue-text';
import styles from './payroll-file-issues.module.css';

import type { IPayrollFileIssue } from '@finny/shared';

/**
 * Everything wrong with a payroll file that was refused, in the order the backend lists it, each
 * with its row and column of the file (UC 4.16, 2a to 2k). Long lists scroll inside the dialog.
 */
export const PayrollFileIssues = ({ issues }: { issues: IPayrollFileIssue[] }) => {
  const describe = usePayrollFileIssueText();
  if (issues.length === 0) return null;

  return (
    <ul className={styles.list}>
      {issues.map((issue) => (
        <li key={[issue.lineNo, issue.code, issue.field].join('-')}>{describe(issue)}</li>
      ))}
    </ul>
  );
};
