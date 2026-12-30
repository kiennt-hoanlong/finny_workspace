import {
  EJournalIssueCode,
  EJournalIssueSeverity,
  EPayrollImportMarkCode,
  IJournalIssue,
  IPayrollImportMark,
  TPayrollImportParams,
} from '@finny/shared';

/** A mark left on a line of a draft, and that line as it is now. */
export interface IPayrollLineMark {
  entryId: string;
  /** The row of the file the draft was made of. */
  row: Pick<IPayrollImportMark, 'lineNo' | 'employeeCode'>;
  code: EPayrollImportMarkCode;
  params: TPayrollImportParams;
  /** Somebody said that the line needs no department ("Đã kiểm, bỏ dấu"). */
  isDismissed: boolean;
  line: { lineNo: number; departmentId: string | null; requiresDepartment: boolean };
}

/**
 * Whether the line still waits for its department. An account that asks for one keeps it waiting
 * whatever was said; on any other, only a code of the file nobody has answered for does.
 */
const isOpen = ({ code, isDismissed, line }: IPayrollLineMark): boolean =>
  line.departmentId === null &&
  (line.requiresDepartment || (code === EPayrollImportMarkCode.DepartmentInvalid && !isDismissed));

/**
 * "Dòng cần bổ sung trước khi ghi sổ": one a draft, whichever of its lines lack something, in the
 * order its first mark comes in.
 */
export const findEntryMarks = (marks: readonly IPayrollLineMark[]): IPayrollImportMark[] => {
  const byEntry = new Map<string, IPayrollImportMark>();
  for (const { entryId, row, code, params, line } of marks.filter(isOpen)) {
    const canDismiss = byEntry.get(entryId)?.canDismiss ?? true;
    byEntry.set(entryId, {
      entryId,
      ...row,
      code,
      params,
      canDismiss: canDismiss && !line.requiresDepartment,
    });
  }
  return [...byEntry.values()];
};

/**
 * What keeps the marked drafts from being posted, by draft, beside what the books say themselves: a
 * department an account asks for is theirs to ask. In the words of a department out of use.
 */
export const findMarkIssues = (
  marks: readonly IPayrollLineMark[],
): Map<string, IJournalIssue[]> => {
  const issues = new Map<string, IJournalIssue[]>();
  for (const { entryId, params, line } of marks.filter(isOpen)) {
    if (line.requiresDepartment) continue;
    const issue: IJournalIssue = {
      code: EJournalIssueCode.LineReferenceInactive,
      severity: EJournalIssueSeverity.Error,
      lineNo: line.lineNo,
      field: 'departmentId',
      params: { reference: params.departmentCode ?? null },
    };
    issues.set(entryId, [...(issues.get(entryId) ?? []), issue]);
  }
  return issues;
};
