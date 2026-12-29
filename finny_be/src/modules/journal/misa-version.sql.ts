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
const ORIGINAL_CHANGES = Prisma.sql`(o."revisionCount"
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
    SELECT o."id", o."companyId", o."status", o."kind", o."origin", o."entryNumber",
      o."entryNumberSeq", o."postingDate", o."documentNumber", o."documentDate",
      o."documentTypeId", o."description", o."postedAt", o."createdById", o."needsMisaReexport",
      COALESCE(m."isClosed" AND m."originalChanges" = ${ORIGINAL_CHANGES}, FALSE) AS "isClosed",
      COALESCE(m."isLeftOpen", FALSE) AS "isLeftOpen", FALSE AS "isEdited",
      FALSE AS "isOriginalChanged"
    FROM "journal_entries" o LEFT JOIN "misa_version_entries" m ON m."journalEntryId" = o."id"
    WHERE o."status"::text = ANY(${[...ON_BOOK_ENTRY_STATUSES]}) AND m."isEdited" IS NOT TRUE
    UNION ALL
    SELECT o."id", m."companyId", o."status", o."kind", o."origin", o."entryNumber",
      o."entryNumberSeq", m."postingDate", m."documentNumber", m."documentDate",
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
