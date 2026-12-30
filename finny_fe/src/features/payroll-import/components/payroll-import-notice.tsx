import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { Callout, formatVnNumber } from '@mindra-ui';

import { formatSalaryMonth } from '../format';
import { composePostedText } from '../posted-text';

import type { IPayrollImportDetail } from '@finny/shared';

import type { IPayrollPostOutcome } from '../types';

interface IPayrollImportNoticeProps {
  detail: IPayrollImportDetail;
  /** What "Ghi sổ lần nhập" has just left behind; `null` until it is pressed. */
  outcome: IPayrollPostOutcome | null;
}

/**
 * The notice under the title of an import (design 4.16): red when every employee of the file was
 * left out (3a, Figma 1680:308500), or when none of the drafts could be posted; amber, with the
 * numbers given, when some could (5a, Figma 1680:308792).
 */
export const PayrollImportNotice = ({ detail, outcome }: IPayrollImportNoticeProps) => {
  const { t } = useTranslation('payrollImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  if (detail.employeeCount === 0) {
    const total = formatVnNumber(detail.skippedCount, 0);
    return (
      <Callout title={t('detail.allSkipped.title', { total })} tone="destructive">
        {t('detail.allSkipped.hint')}
      </Callout>
    );
  }
  if (outcome === null) return null;
  if (outcome.posted === null) {
    const month = formatSalaryMonth(detail.salaryMonth);
    return (
      <Callout title={t('action.post.none', { month })} tone="destructive">
        {t('action.post.noneHint')}
      </Callout>
    );
  }

  const { title, numbers } = composePostedText(t, outcome.posted, company);
  // Drafts posted one by one since are out of it; the import may not have been read again yet.
  const left = Math.min(detail.draftCount, outcome.posted.payrollImport.draftCount);
  return (
    <Callout title={t('action.post.doneWithNumbers', { done: title, numbers })} tone="warning">
      {left === 1
        ? t('action.post.leftOne')
        : t('action.post.leftMany', { total: formatVnNumber(left, 0) })}
    </Callout>
  );
};
