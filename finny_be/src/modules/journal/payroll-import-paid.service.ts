import { EJournalEntryCopyKind, EJournalEntryStatus, EPayrollImportStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { firstOfMonth } from '../../common/rules/calendar';
import { toDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { findPaidEmployees, TPaidReason } from './payroll-import-paid.rules';

/**
 * Only an entry that left the books is made again ("Lập lại bút toán đúng"): one reversed, and before
 * v0.4.0 one cancelled too.
 */
const LEFT_THE_BOOKS: ReadonlySet<EJournalEntryStatus> = new Set([
  EJournalEntryStatus.Reversed,
  EJournalEntryStatus.Cancelled,
]);

/** Who has pay of a month already, by the payroll files of the month (UC 4.16, 2i). */
@Injectable()
export class PayrollImportPaidService {
  constructor(private readonly prisma: PrismaService) {}

  /** By employee id, whatever file they are of; nobody else is in it. `salaryMonth`: `YYYY-MM`. */
  async find(companyId: string, salaryMonth: string): Promise<Map<string, TPaidReason>> {
    const entries = await this.prisma.journalEntry.findMany({
      where: {
        companyId,
        payrollImport: { salaryMonth: toDateColumn(firstOfMonth(salaryMonth)) },
      },
      select: {
        id: true,
        status: true,
        payrollEmployeeId: true,
        payrollImport: { select: { status: true } },
      },
    });
    const madeAgain = await this.findMadeAgain(
      companyId,
      entries.filter(({ status }) => LEFT_THE_BOOKS.has(status)).map(({ id }) => id),
    );
    return findPaidEmployees(
      entries.flatMap(({ id, status, payrollEmployeeId, payrollImport }) =>
        payrollEmployeeId === null || payrollImport === null
          ? []
          : [
              {
                employeeId: payrollEmployeeId,
                status,
                isImportInForce: payrollImport.status !== EPayrollImportStatus.Cancelled,
                madeAgain: madeAgain.get(id) ?? [],
              },
            ],
      ),
    );
  }

  /**
   * What each of `entryIds` was made again as, cancelled ones left out. That one may have been
   * reversed and made again in its turn: all of them are there.
   */
  private async findMadeAgain(
    companyId: string,
    entryIds: readonly string[],
  ): Promise<ReadonlyMap<string, EJournalEntryStatus[]>> {
    const madeAgain = new Map<string, EJournalEntryStatus[]>();
    if (entryIds.length === 0) {
      return madeAgain;
    }
    const rows = await this.prisma.$queryRaw<{ firstId: string; status: EJournalEntryStatus }[]>`
      WITH RECURSIVE "made" AS (
        SELECT "id", "id" AS "firstId", "status"
        FROM "journal_entries"
        WHERE "companyId" = ${companyId} AND "id" IN (${Prisma.join([...entryIds])})
        UNION
        SELECT "again"."id", "made"."firstId", "again"."status"
        FROM "made"
        JOIN "journal_entries" AS "again" ON "again"."copiedFromEntryId" = "made"."id"
        WHERE "again"."companyId" = ${companyId}
          AND "again"."copyKind" = ${EJournalEntryCopyKind.Redo}::"JournalEntryCopyKind"
      )
      SELECT "firstId", "status"::text FROM "made"
      WHERE "id" <> "firstId" AND "status" <> 'CANCELLED'`;
    rows.forEach(({ firstId, status }) => {
      madeAgain.set(firstId, [...(madeAgain.get(firstId) ?? []), status]);
    });
    return madeAgain;
  }
}
