import {
  EJournalIssueCode,
  IJournalIssue,
  IPayrollNumberRange,
  IPostedPayrollImport,
} from '@finny/shared';
import { z } from 'zod';
import type { IRefusedDraft } from './journal-batch-check.service';
import type { IPostedDraft } from './journal-batch-posting.service';
import type { IEntryViewOptions } from './journal-entry.view';

/** An entry of an import, by employee code: the order the numbers go in (QT-82 f). */
export interface IPayrollImportEntryRef {
  id: string;
  employeeCode: string;
  /** Its row of the file; `null` for an import made before v0.4.0. */
  fileLineNo: number | null;
}

/** What a posting did, and with which numbers. */
export type TPayrollPosting = Pick<
  IPostedPayrollImport,
  'postedCount' | 'entryNumbers' | 'documentNumbers'
>;

const rangeOf = (numbers: readonly string[]): IPayrollNumberRange | null => {
  const [first] = numbers;
  const last = numbers.at(-1);
  return first === undefined || last === undefined ? null : { first, last };
};

/**
 * `null` when nothing was posted. A document number typed on a draft beforehand is in no range: it
 * does not follow the others.
 */
export const describePosting = (posted: readonly IPostedDraft[]): TPayrollPosting | null => {
  const entryNumbers = rangeOf(posted.map(({ entryNumber }) => entryNumber));
  return entryNumbers === null
    ? null
    : {
        postedCount: posted.length,
        entryNumbers,
        documentNumbers: rangeOf(
          posted
            .filter(({ isDocumentNumberGiven }) => isDocumentNumberGiven)
            .map(({ documentNumber }) => documentNumber),
        ),
      };
};

const rangeSchema = z.object({ first: z.string(), last: z.string() });
const loggedPostingSchema = z.object({
  entryCount: z.number(),
  entryNumbers: rangeSchema,
  documentNumbers: rangeSchema.nullish(),
  entryId: z.never().optional(),
});

/**
 * What "Ghi sổ lần nhập" did, as `PayrollImportStateService.markPosted` logs it. `null` for a draft
 * posted on its own page, which the log names.
 */
export const readLoggedPosting = (after: unknown): TPayrollPosting | null => {
  const { data } = loggedPostingSchema.safeParse(after);
  return data === undefined
    ? null
    : {
        postedCount: data.entryCount,
        entryNumbers: data.entryNumbers,
        documentNumbers: data.documentNumbers ?? null,
      };
};

/** What each of these issues quotes that says whose pay it is about, or where they work. */
const NAMING_PARAMS: ReadonlyMap<string, string> = new Map([
  [EJournalIssueCode.LineReferenceInactive, 'reference'],
  [EJournalIssueCode.EmployeePaidAlready, 'employeeCode'],
]);

/**
 * What keeps the draft of one employee, or one made from it, as somebody who may post it is told.
 * Who may not see pay is told neither the employee nor what the lines name, such as the department
 * the file gives that employee (QT-59 d), as on the marks of the import.
 */
export const maskDraftIssues = (
  issues: readonly IJournalIssue[],
  { canSeePayroll }: IEntryViewOptions,
): IJournalIssue[] =>
  issues.map((issue) => {
    const named = NAMING_PARAMS.get(issue.code);
    return canSeePayroll || named === undefined
      ? issue
      : { ...issue, params: { ...issue.params, [named]: null } };
  });

/** 5a: each issue with the draft it keeps, the employee that one pays and their row of the file. */
export const composePayrollIssues = (
  refused: readonly IRefusedDraft[],
  entries: readonly IPayrollImportEntryRef[],
  options: IEntryViewOptions,
): IJournalIssue[] => {
  const refs = new Map(entries.map((entry) => [entry.id, entry]));
  return refused.flatMap(({ id, issues }) => {
    const ref = refs.get(id);
    const params = {
      // The draft it leads to is this one person's pay.
      employeeCode: options.canSeePayroll ? (ref?.employeeCode ?? null) : null,
      fileLineNo: ref?.fileLineNo ?? null,
    };
    return maskDraftIssues(issues, options).map((issue) => ({
      ...issue,
      entryId: id,
      params: { ...issue.params, ...params },
    }));
  });
};
