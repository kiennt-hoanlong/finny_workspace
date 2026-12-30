import {
  EJournalEntryCopyKind,
  EJournalEntryStatus,
  EPayrollImportSkipReason,
  EPayrollImportStatus,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { firstOfMonth, lastOfMonth } from '../../common/rules/calendar';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { LedgerCatalogService } from './ledger-catalog.service';
import { findPaidEmployees, IPaidMonth, TPaidReason } from './payroll-import-paid.rules';
import { toSalaryMonth } from './payroll-import.view';

type TTx = Prisma.TransactionClient;

/**
 * Only an entry that left the books is made again ("Lập lại bút toán đúng"): one reversed, and before
 * v0.4.0 one cancelled too.
 */
const LEFT_THE_BOOKS: ReadonlySet<EJournalEntryStatus> = new Set([
  EJournalEntryStatus.Reversed,
  EJournalEntryStatus.Cancelled,
]);

/** Whose pay an entry is, and of which month. */
interface IPay {
  employeeId: string;
  employeeCode: string;
  salaryMonth: Date;
}

interface IPaidQuery {
  /** The transaction that asks; none for a check before it. */
  db?: TTx;
  /** One employee alone. */
  employeeId?: string;
  /** An entry made again that is left out of what is counted. */
  exceptId?: string | null;
}

/**
 * Who has pay of a month already, by the payroll files of the month and what "Lập lại bút toán đúng"
 * made of their entries (UC 4.16, 2i): nobody has two that count.
 */
@Injectable()
export class PayrollImportPaidService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: LedgerCatalogService,
  ) {}

  /**
   * By employee id, whatever file they are of; nobody else is in it. `salaryMonth`: `YYYY-MM`.
   * Asked in the transaction that pays them, once the period of the month is held, it misses nobody:
   * see `holdMonthOf`. `exceptId`: see `findOther`.
   */
  async find(
    companyId: string,
    salaryMonth: string,
    { db = this.prisma, employeeId, exceptId = null }: IPaidQuery = {},
  ): Promise<Map<string, TPaidReason>> {
    const entries = await db.journalEntry.findMany({
      where: {
        companyId,
        payrollImport: { salaryMonth: toDateColumn(firstOfMonth(salaryMonth)) },
        payrollEmployeeId: employeeId,
      },
      select: {
        id: true,
        status: true,
        payrollEmployeeId: true,
        payrollImport: { select: { status: true } },
      },
    });
    const madeAgain = await this.findMadeAgain(db, companyId, {
      entryIds: entries.filter(({ status }) => LEFT_THE_BOOKS.has(status)).map(({ id }) => id),
      exceptId,
    });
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
   * Holds the period of the month an entry is somebody's pay of until the transaction ends; nothing
   * for an entry that is nobody's. A write asks for it before `findOther`, and an import holds that
   * period too before it looks who is paid: of two at the same time, the second finds what the first
   * one made. No index can say it: a reversed entry keeps its month while it is made again.
   */
  async holdMonthOf(tx: TTx, companyId: string, entryId: string): Promise<void> {
    const pay = await this.findPay(tx, companyId, entryId);
    if (pay === null) {
      return;
    }
    const lastDay = lastOfMonth(fromDateColumn(pay.salaryMonth));
    const { period } = await this.catalog.findPeriodByDate(tx, companyId, lastDay);
    await this.catalog.lockPeriodsForChange(tx, companyId, period === null ? [] : [period.id]);
  }

  /**
   * The pay somebody has already for the month an entry is their pay of, whoever or whatever made
   * it: a draft, or an entry in the books. Asked before that entry is made again, or comes back from
   * its reversal; `null` too for an entry that is nobody's pay.
   *
   * `exceptId`: that entry itself, when it is one made again: it does not count against itself.
   */
  async findOther(
    db: TTx,
    companyId: string,
    entryId: string,
    { exceptId }: Pick<IPaidQuery, 'exceptId'> = {},
  ): Promise<IPaidMonth | null> {
    const pay = await this.findPay(db, companyId, entryId);
    if (pay === null) {
      return null;
    }
    const { employeeId, employeeCode } = pay;
    const salaryMonth = toSalaryMonth(pay.salaryMonth);
    const paid = await this.find(companyId, salaryMonth, { db, employeeId, exceptId });
    return paid.get(employeeId) === EPayrollImportSkipReason.EmployeeAlreadyPaid
      ? { employeeCode, salaryMonth }
      : null;
  }

  /**
   * Whose pay an entry is: of a payroll import, or what "Lập lại bút toán đúng" made of such a one.
   * "Nhân bản" makes nobody's: what is typed over it says what that entry is.
   */
  private async findPay(db: TTx, companyId: string, entryId: string): Promise<IPay | null> {
    const [pay] = await db.$queryRaw<IPay[]>`
      WITH RECURSIVE "source" AS (
        SELECT "id", "copiedFromEntryId", "copyKind", "payrollImportId", "payrollEmployeeId"
        FROM "journal_entries"
        WHERE "id" = ${entryId} AND "companyId" = ${companyId}
        UNION ALL
        SELECT "entry"."id", "entry"."copiedFromEntryId", "entry"."copyKind",
          "entry"."payrollImportId", "entry"."payrollEmployeeId"
        FROM "source"
        JOIN "journal_entries" AS "entry" ON "entry"."id" = "source"."copiedFromEntryId"
        WHERE "source"."copyKind" = ${EJournalEntryCopyKind.Redo}::"JournalEntryCopyKind"
      )
      SELECT "employee"."id" AS "employeeId", "employee"."code" AS "employeeCode",
        "import"."salaryMonth"
      FROM "source"
      JOIN "payroll_imports" AS "import" ON "import"."id" = "source"."payrollImportId"
      JOIN "employees" AS "employee" ON "employee"."id" = "source"."payrollEmployeeId"`;
    return pay ?? null;
  }

  /**
   * What each of `entryIds` was made again as, cancelled ones left out. That one may have been
   * reversed and made again in its turn: all of them are there.
   */
  private async findMadeAgain(
    db: TTx,
    companyId: string,
    { entryIds, exceptId }: { entryIds: readonly string[]; exceptId: string | null },
  ): Promise<ReadonlyMap<string, EJournalEntryStatus[]>> {
    const madeAgain = new Map<string, EJournalEntryStatus[]>();
    if (entryIds.length === 0) {
      return madeAgain;
    }
    const rows = await db.$queryRaw<{ firstId: string; status: EJournalEntryStatus }[]>`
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
      WHERE "id" <> "firstId" AND "status" <> 'CANCELLED'
        AND "id" IS DISTINCT FROM ${exceptId}::text`;
    rows.forEach(({ firstId, status }) => {
      madeAgain.set(firstId, [...(madeAgain.get(firstId) ?? []), status]);
    });
    return madeAgain;
  }
}
