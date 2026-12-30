import { IJournalIssue, IPayrollNumberRange, IPostedPayrollImport } from '@finny/shared';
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

/** What an issue of any code quotes of the lines: whose pay it is about, or what they name. */
const NAMING_PARAMS = ['reference', 'employeeCode'] as const;

/**
 * What keeps a draft with lines about pay, as somebody who may post it is told. Who may not see them
 * is told neither the employee nor what the lines name, such as the department the file gives that
 * employee (QT-59 d), as on the marks of the import.
 */
export const maskDraftIssues = (
  issues: readonly IJournalIssue[],
  { canSeePayroll }: IEntryViewOptions,
): IJournalIssue[] =>
  issues.map((issue) => {
    const named = NAMING_PARAMS.filter((param) => issue.params?.[param] !== undefined);
    return canSeePayroll || named.length === 0
      ? issue
      : {
          ...issue,
          params: { ...issue.params, ...Object.fromEntries(named.map((param) => [param, null])) },
        };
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
