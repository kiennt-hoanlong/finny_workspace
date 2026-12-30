import { EJournalBlockerCode, EJournalIssueCode } from '@finny/shared';

import type { IJournalIssue } from '@finny/shared';

/** The entry that pays somebody the month already, which a refusal names and leads to. */
export interface IPayHolder {
  id: string;
  /** Empty of a draft. */
  number: string;
  /** `yyyy-mm-dd`: its posting date. */
  date: string;
}

const asText = (param: unknown): string => (typeof param === 'string' ? param : '');

const NAMING_CODES: readonly string[] = [
  EJournalIssueCode.EmployeePaidAlready,
  EJournalBlockerCode.OriginalPaidAgain,
];

/**
 * UC 4.16, 2i: of what the server refused, the other pay of the month. `null` when it was refused
 * for something else.
 */
export const readPayHolder = (issues: readonly IJournalIssue[]): IPayHolder | null => {
  const params = issues.find(({ code }) => NAMING_CODES.includes(code))?.params;
  const id = asText(params?.holderId);
  return id ? { id, number: asText(params?.holderNumber), date: asText(params?.holderDate) } : null;
};
