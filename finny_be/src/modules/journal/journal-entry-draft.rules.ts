import {
  EDocumentNumberSource,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalEntryInput,
  IJournalIssue,
  sumDong,
  TJournalIssueParam,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { composeContraAccountText, IContraLine } from './journal-pairs.rules';

const blankToNull = (text: string | null): string | null => (text?.trim() ? text.trim() : null);

/**
 * What `journal_entries.exchangeRate` holds since each line works out its own rate. The column stays
 * for the entries saved while one rate was typed for all their lines.
 */
export const NO_ENTRY_RATE = '1';

/**
 * The general part of an entry as it is saved (Bảng 4.2a): a number the system gives is never
 * typed, and a number typed is never "expected".
 */
export const normalizeEntryHeader = <TInput extends IJournalEntryInput>(input: TInput): TInput => {
  const isSystem = input.documentNumberSource === EDocumentNumberSource.System;
  return {
    ...input,
    documentNumber: isSystem ? null : blankToNull(input.documentNumber),
    expectedDocumentNumber: isSystem ? blankToNull(input.expectedDocumentNumber) : null,
    description: input.description.trim(),
  };
};

/** The contra accounts of every line (QT-16), saved with the line. */
export const composeContraTexts = (lines: readonly IContraLine[]): string[] =>
  lines.map((line) => composeContraAccountText(line, lines));

/** Bảng 4.2b: an entry in dong adds up its debits, to the dong whatever their size. */
export const totalOf = (lines: readonly { debit: number }[]): Prisma.Decimal =>
  new Prisma.Decimal(String(sumDong(lines.map(({ debit }) => debit))));

/** D-14: what a save of a draft does to its saved lines. */
export interface ILinePlan<TLine> {
  /** Saved lines left out of the list. */
  deletedIds: string[];
  /** Saved lines sent again with their id, changed in place, at their new place. */
  updated: { id: string; lineNo: number; line: TLine }[];
  created: { lineNo: number; line: TLine }[];
  /** Ids sent that are not lines of this entry, or sent twice: the save is refused. */
  unknownIds: string[];
}

/**
 * D-14: a line sent with the id of a saved line is that line, changed in place; a line without an
 * id is new; a saved line left out is deleted. Each line takes its place in the list as `lineNo`.
 */
export const planLineChanges = <TLine extends { id?: string }>(
  savedIds: readonly string[],
  lines: readonly TLine[],
): ILinePlan<TLine> => {
  const saved = new Set(savedIds);
  const seen = new Set<string>();
  const plan: ILinePlan<TLine> = { deletedIds: [], updated: [], created: [], unknownIds: [] };
  lines.forEach((line, index) => {
    const lineNo = index + 1;
    if (line.id === undefined) {
      plan.created.push({ lineNo, line });
      return;
    }
    if (!saved.has(line.id) || seen.has(line.id)) {
      plan.unknownIds.push(line.id);
      return;
    }
    seen.add(line.id);
    plan.updated.push({ id: line.id, lineNo, line });
  });
  plan.deletedIds = savedIds.filter((id) => !seen.has(id));
  return plan;
};

const DOCUMENT_FIELDS: readonly string[] = ['documentTypeId', 'documentNumber', 'documentDate'];

const missingOf = (issue: IJournalIssue): string[] => {
  const missing: TJournalIssueParam | undefined = issue.params?.missing;
  return Array.isArray(missing) ? missing : [];
};

/**
 * `findDocumentIssues` takes a number the system gives as present; the numbering service says
 * when it is not (QT-10 k). The two are one issue on the form: their fields are merged, in the
 * order of the form, and the stricter severity is kept.
 */
export const mergeDocumentInfoIssues = (issues: readonly IJournalIssue[]): IJournalIssue[] => {
  const isInfo = (issue: IJournalIssue): boolean =>
    issue.code === EJournalIssueCode.DocumentInfoMissing;
  const infos = issues.filter(isInfo);
  if (infos.length < 2) return [...issues];
  const missing = new Set(infos.flatMap(missingOf));
  const merged: IJournalIssue = {
    code: EJournalIssueCode.DocumentInfoMissing,
    severity: infos.some(({ severity }) => severity === EJournalIssueSeverity.Error)
      ? EJournalIssueSeverity.Error
      : EJournalIssueSeverity.Warning,
    params: { missing: DOCUMENT_FIELDS.filter((field) => missing.has(field)) },
  };
  return [merged, ...issues.filter((issue) => !isInfo(issue))];
};
