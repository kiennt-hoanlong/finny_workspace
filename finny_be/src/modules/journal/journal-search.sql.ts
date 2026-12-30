import { EJournalEntryOrigin } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { escapeLikePattern } from '../../database/prisma-filters';
import { NAMELESS_PAYROLL_DESCRIPTION } from './journal-payroll.rules';
import { PAY_ORIGIN } from './journal-payroll.sql';

/** What the search box of the books looks in, besides the description. */
export interface IEntrySearch {
  words: string;
  /**
   * QT-59 d: whoever may not see pay finds an entry of a payroll import by its description only when
   * they read it too (`maskEntryDescription`).
   */
  canSeePayroll: boolean;
  /** The number a draft expects (4.2), which an entry in the books no longer has. */
  withExpectedNumber: boolean;
}

/**
 * The condition of routes 4.1 and 4.2 on the entries `e`: the words anywhere in the entry number,
 * the document number or the description, whatever their case and Vietnamese marks (the trigram
 * indexes of migration fin13_journal_search_indexes serve each column).
 */
export const entrySearchSql = ({
  words,
  canSeePayroll,
  withExpectedNumber,
}: IEntrySearch): Prisma.Sql => {
  const pattern = `%${escapeLikePattern(words)}%`;
  const holds = (column: string): Prisma.Sql =>
    Prisma.sql`fold_search_text(${Prisma.raw(column)}) LIKE fold_search_text(${pattern})`;
  const description = canSeePayroll
    ? holds('e."description"')
    : Prisma.sql`(${holds('e."description"')}
        AND (${PAY_ORIGIN} <> ${EJournalEntryOrigin.PayrollImport}::"JournalEntryOrigin"
          OR e."description" ~ ${NAMELESS_PAYROLL_DESCRIPTION.source}))`;
  return Prisma.sql`(${holds('e."entryNumber"')}
    OR ${holds('e."documentNumber"')}
    ${withExpectedNumber ? Prisma.sql`OR ${holds('e."expectedDocumentNumber"')}` : Prisma.empty}
    OR ${description})`;
};
