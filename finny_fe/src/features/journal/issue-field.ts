import { EJournalIssueCode } from '@finny/shared';

import type { IJournalIssue } from '@finny/shared';

/** The boxes of "Thông tin chung" a sentence can go under. */
const FIELD_NAMES = [
  'postingDate',
  'documentDate',
  'documentTypeId',
  'documentNumber',
  'description',
  'currencyCode',
] as const;

export type TEntryFieldName = (typeof FIELD_NAMES)[number];

/** The box an issue without a line is about: the server names it, or its code tells. */
export const getIssueField = ({ code, field }: IJournalIssue): TEntryFieldName | null => {
  const isPeriod =
    code === EJournalIssueCode.PeriodNotOpen ||
    code === EJournalIssueCode.PeriodNotFound ||
    code === EJournalIssueCode.PeriodBeforeFirst;
  if (isPeriod) return 'postingDate';
  const isNumber =
    code === EJournalIssueCode.DocumentNumberDuplicate ||
    code === EJournalIssueCode.DocumentNumberExceedsSequence ||
    code === EJournalIssueCode.DocumentSequenceClosed;
  if (isNumber) return 'documentNumber';
  return FIELD_NAMES.find((name) => name === field) ?? null;
};

/** Every box an issue without a line is about: a document may lack its type, number and date at once. */
export const getIssueFields = (issue: IJournalIssue): TEntryFieldName[] => {
  const missing = issue.params?.missing;
  if (issue.code === EJournalIssueCode.DocumentInfoMissing && Array.isArray(missing)) {
    return FIELD_NAMES.filter((name) => missing.includes(name));
  }
  const field = getIssueField(issue);
  return field ? [field] : [];
};
