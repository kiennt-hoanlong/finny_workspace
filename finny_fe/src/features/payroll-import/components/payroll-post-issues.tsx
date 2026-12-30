import { useTranslation } from 'react-i18next';

import { formatVnNumber } from '@mindra-ui';

import { usePostIssueRows } from '../use-post-issue-rows';
import { PayrollDraftRows } from './payroll-draft-rows';

import type { IJournalIssue } from '@finny/shared';

/**
 * "Lỗi khi ghi sổ" (UC 4.16, 5a): what keeps each draft that "Ghi sổ lần nhập" left behind. It lasts
 * as long as the page, but for a mark taken off since: pressing the button again brings it back.
 */
export const PayrollPostIssues = ({ issues }: { issues: IJournalIssue[] }) => {
  const { t } = useTranslation('payrollImport');
  const rows = usePostIssueRows(issues);
  if (rows.length === 0) return null;

  return (
    <PayrollDraftRows
      note={t('detail.issues.count', { count: rows.length, total: formatVnNumber(rows.length, 0) })}
      rows={rows}
      textLabel={t('detail.issues.column.error')}
      title={t('detail.issues.title')}
    />
  );
};
