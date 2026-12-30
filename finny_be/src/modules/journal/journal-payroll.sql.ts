import { Prisma } from '@prisma/client';

/** `payOriginOf`, of the entry `e`. */
export const PAY_ORIGIN = Prisma.sql`COALESCE((
    SELECT o."origin" FROM "journal_entries" o WHERE o."id" = e."reversesEntryId"), e."origin")`;
