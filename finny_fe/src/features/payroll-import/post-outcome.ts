import { EJournalIssueCode } from '@finny/shared';

import type { IJournalIssue } from '@finny/shared';

import type { IPayrollPostOutcome } from './types';

/** What a row marked for its department says when its draft is posted (UC 4.16, 2k). */
const isOfMark = ({ code, field }: IJournalIssue): boolean =>
  code === EJournalIssueCode.LineReferenceInactive && field === 'departmentId';

/**
 * What "Ghi sổ lần nhập" left to put right, once "Đã kiểm, bỏ dấu" let the draft `entryId` go
 * without its department: anything else that keeps it back is still told. `null` when nothing is.
 */
export const dropMarkIssues = (
  { posted, issues }: IPayrollPostOutcome,
  entryId: string,
): IPayrollPostOutcome | null => {
  const left = issues.filter((issue) => issue.entryId !== entryId || !isOfMark(issue));
  return left.length > 0 ? { posted, issues: left } : null;
};
