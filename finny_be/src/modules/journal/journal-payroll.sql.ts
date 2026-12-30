import { EJournalEntryOrigin } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** `payOriginOf`, of the entry `e`. */
export const PAY_ORIGIN = Prisma.sql`(CASE WHEN e."payrollSourceMonth" IS NULL THEN e."origin"
    ELSE ${EJournalEntryOrigin.PayrollImport}::"JournalEntryOrigin" END)`;
