import { EJournalIssueCode, EJournalIssueSeverity, IJournalIssue } from '@finny/shared';

/** The profit kept from the years before; the accounts below it, if a company adds any, count too. */
const PRIOR_YEARS_PROFIT_CODE = '4211';

/** How the description of a restatement begins, and the year it is about. */
const RESTATED_YEAR = /^sai\s+sót\s+trọng\s+yếu\s+năm\s+(\d{4})(?!\d)/iu;

export interface IRestatementText {
  description: string;
  /** Of the accounts on the lines. */
  accountCodes: readonly string[];
}

/**
 * UC 4.4: the year whose material error the entry corrects, by what its description begins with and
 * a line on 4211. `null` for any other entry, such as the one that moves 4212 to 4211 on 01/01.
 */
export const findRestatedYear = ({
  description,
  accountCodes,
}: IRestatementText): number | null => {
  const year = RESTATED_YEAR.exec(description.normalize('NFC').trim())?.[1];
  const isThroughProfit = accountCodes.some((code) => code.startsWith(PRIOR_YEARS_PROFIT_CODE));
  return year !== undefined && isThroughProfit ? Number(year) : null;
};

/** UC 4.4, 6i. A draft is saved with it; a posting and an amendment are refused. */
export const composeRestatementIssue = (fiscalYear: number): IJournalIssue => ({
  code: EJournalIssueCode.RestatedYearNotIssued,
  severity: EJournalIssueSeverity.Warning,
  params: { fiscalYear },
});
