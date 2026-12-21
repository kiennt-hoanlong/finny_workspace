import { useTranslation } from 'react-i18next';

import { composeFileIssueParams, listFaultyColumns } from './format';

import type { IPayrollFileIssue } from '@finny/shared';

/**
 * The sentence of one thing wrong with a payroll file (UC 4.16, 2a to 2k), which starts with where
 * it is: "Dòng 3, cột Lương, Phụ cấp: …". A column goes by its header in the template, which is in
 * Vietnamese whatever language the screen is in, so that it can be found in the file.
 */
export const usePayrollFileIssueText = () => {
  const { t } = useTranslation('payrollImport');

  return (issue: IPayrollFileIssue): string => {
    const params = composeFileIssueParams(issue);
    const { line } = params;
    const columns = listFaultyColumns(issue)
      .map((column) => t(`fileColumn.${column}`))
      .join(', ');
    const place = columns ? t('filePlace.cell', { line, columns }) : t('filePlace.row', { line });
    return t(`fileIssue.${issue.code}`, { ...params, place });
  };
};
