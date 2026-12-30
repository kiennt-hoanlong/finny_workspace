import { EBooksVersion, EJournalEntryStatus, ON_BOOK_ENTRY_STATUSES } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** A table of lines or of files, and which of its rows `x` count for the entry `e`. */
export interface IBooksTable {
  name: Prisma.Sql;
  counts: Prisma.Sql;
}

/** Where a version of the books is read from. */
export interface IBooksSql {
  /**
   * The relation of its entries, `e` to what reads it, each with its marks (`IMisaMarks`). In the
   * original books it holds every entry, drafts too, and no mark.
   */
  entries: Prisma.Sql;
  lines: readonly IBooksTable[];
  files: readonly IBooksTable[];
}

/** `originalChangesOf`, of the original `o`. */
export const ORIGINAL_CHANGES = Prisma.sql`(o."revisionCount"
  + CASE WHEN o."status" = ${EJournalEntryStatus.Cancelled}::"JournalEntryStatus" THEN 1 ELSE 0 END)`;

const ORIGINAL_BOOKS: IBooksSql = {
  entries: Prisma.sql`(
    SELECT o.*, FALSE AS "isClosed", FALSE AS "isLeftOpen", FALSE AS "isEdited",
      FALSE AS "isOriginalChanged"
    FROM "journal_entries" o)`,
  lines: [{ name: Prisma.sql`"journal_entry_lines"`, counts: Prisma.sql`TRUE` }],
  files: [
    { name: Prisma.sql`"journal_entry_attachments"`, counts: Prisma.sql`x."detachedAt" IS NULL` },
  ],
};

/**
 * `isInMisaVersion`, `readMisaMarks` and the content of each entry (`toMisaDetailRow`): those that
 * follow their original, then those edited here. The conditions on `e` reach the indexes of both
 * tables, as long as the two halves give the same columns in the same types.
 */
const MISA_BOOKS: IBooksSql = {
  entries: Prisma.sql`(
    SELECT o."id", o."companyId", o."status", o."kind", o."origin", o."payrollSourceMonth",
      o."entryNumber", o."entryNumberSeq", o."postingDate", o."documentNumber", o."documentDate",
      o."documentTypeId", o."description", o."postedAt", o."createdById", o."needsMisaReexport",
      COALESCE(m."isClosed" AND m."originalChanges" = ${ORIGINAL_CHANGES}, FALSE) AS "isClosed",
      COALESCE(m."isLeftOpen", FALSE) AS "isLeftOpen", FALSE AS "isEdited",
      FALSE AS "isOriginalChanged"
    FROM "journal_entries" o LEFT JOIN "misa_version_entries" m ON m."journalEntryId" = o."id"
    WHERE o."status"::text = ANY(${[...ON_BOOK_ENTRY_STATUSES]}) AND m."isEdited" IS NOT TRUE
    UNION ALL
    SELECT o."id", m."companyId", o."status", o."kind", o."origin", o."payrollSourceMonth",
      o."entryNumber", o."entryNumberSeq", m."postingDate", m."documentNumber", m."documentDate",
      m."documentTypeId", m."description", o."postedAt", o."createdById", o."needsMisaReexport",
      m."isClosed" AND m."originalChanges" = ${ORIGINAL_CHANGES}, m."isLeftOpen", TRUE,
      m."originalChanges" <> ${ORIGINAL_CHANGES}
    FROM "misa_version_entries" m JOIN "journal_entries" o ON o."id" = m."journalEntryId"
    WHERE m."isEdited")`,
  lines: [
    { name: Prisma.sql`"journal_entry_lines"`, counts: Prisma.sql`NOT e."isEdited"` },
    { name: Prisma.sql`"misa_version_lines"`, counts: Prisma.sql`e."isEdited"` },
  ],
  files: [
    {
      name: Prisma.sql`"journal_entry_attachments"`,
      counts: Prisma.sql`x."detachedAt" IS NULL AND NOT e."isEdited"`,
    },
    { name: Prisma.sql`"misa_version_attachments"`, counts: Prisma.sql`e."isEdited"` },
  ],
};

/** The period of the books an entry of the MISA version is in, by its posting date there. */
export interface IMisaPeriodAsk {
  companyId: string;
  startDate: Date;
  endDate: Date;
}

/** The entries of a period in the MISA version, those closed or the others, in the order of the books. */
export const findMisaPeriodIds = async (
  tx: Prisma.TransactionClient,
  { companyId, startDate, endDate, isClosed }: IMisaPeriodAsk & { isClosed: boolean },
): Promise<string[]> => {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT e."id" FROM ${MISA_BOOKS.entries} e
    WHERE e."companyId" = ${companyId} AND e."postingDate" BETWEEN ${startDate} AND ${endDate}
      AND e."isClosed" = ${isClosed}
    ORDER BY e."postingDate", e."entryNumberSeq", e."id"`;
  return rows.map(({ id }) => id);
};

/** The partners on the entries of a period in the MISA version, those closed and the others. */
export const findMisaPeriodPartnerIds = async (
  tx: Prisma.TransactionClient,
  { companyId, startDate, endDate }: IMisaPeriodAsk,
): Promise<string[]> => {
  const partners = MISA_BOOKS.lines.map(
    ({ name, counts }) => Prisma.sql`
      SELECT x."partnerId" FROM ${MISA_BOOKS.entries} e
      JOIN ${name} x ON x."journalEntryId" = e."id" AND ${counts}
      WHERE e."companyId" = ${companyId} AND e."postingDate" BETWEEN ${startDate} AND ${endDate}
        AND x."partnerId" IS NOT NULL`,
  );
  const rows = await tx.$queryRaw<{ partnerId: string }[]>`${Prisma.join(partners, ' UNION ')}`;
  return rows.map(({ partnerId }) => partnerId);
};

export const booksSqlOf = (version: EBooksVersion | undefined): IBooksSql =>
  version === EBooksVersion.Misa ? MISA_BOOKS : ORIGINAL_BOOKS;

/** Whether the entry `e` has a line or a file `x` that meets the condition. */
export const hasRowSql = (
  tables: readonly IBooksTable[],
  condition: Prisma.Sql = Prisma.sql`TRUE`,
): Prisma.Sql =>
  Prisma.sql`(${Prisma.join(
    tables.map(
      ({ name, counts }) => Prisma.sql`EXISTS (
        SELECT 1 FROM ${name} x
        WHERE x."journalEntryId" = e."id" AND ${counts} AND ${condition})`,
    ),
    ' OR ',
  )})`;
