import { EJournalEntryStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PayrollImportStatus, Prisma } from '@prisma/client';
import { firstOfMonth, lastOfMonth } from '../../common/rules/calendar';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { PAYABLE_TO_EMPLOYEES } from './journal-payroll.rules';

type TTx = Prisma.TransactionClient;

/** An entry that still counts: one cancelled or reversed repeats no pay. */
const IN_FORCE = [EJournalEntryStatus.Draft, EJournalEntryStatus.Posted];

/** "Ghi Có 334, kể cả tài khoản con": what is owed to employees. */
const OWES_PAY = {
  credit: { gt: 0 },
  account: { code: { startsWith: PAYABLE_TO_EMPLOYEES } },
} satisfies Prisma.JournalEntryLineWhereInput;

/**
 * "Tháng này đã có lương nhập bù, kiểm để tránh ghi hai lần": the pay of a month may come from a
 * payroll file (UC 4.16) and from a file of entries (UC 4.17), and must not be written twice. It is
 * said on both pages, each time they are opened, and stops nothing.
 */
@Injectable()
export class EntryImportPayrollService {
  /** Whether a month this import owes pay for, by its document dates, has a payroll import. */
  async hasPayrollImport(db: TTx, companyId: string, entryImportId: string): Promise<boolean> {
    const entries = await db.journalEntry.findMany({
      where: {
        companyId,
        status: { in: IN_FORCE },
        documentDate: { not: null },
        // Its own entries, and the drafts that took rows of its file.
        lines: { some: { entryImportId, ...OWES_PAY } },
      },
      distinct: ['documentDate'],
      select: { documentDate: true },
    });
    const months = new Set(
      entries.flatMap(({ documentDate }) =>
        documentDate === null ? [] : [firstOfMonth(fromDateColumn(documentDate).slice(0, 7))],
      ),
    );
    if (months.size === 0) {
      return false;
    }
    const found = await db.payrollImport.findFirst({
      where: {
        companyId,
        salaryMonth: { in: [...months].map(toDateColumn) },
        status: { not: PayrollImportStatus.CANCELLED },
        journalEntries: { some: { status: { in: IN_FORCE } } },
      },
      select: { id: true },
    });
    return found !== null;
  }

  /**
   * The other way round, for the page of a payroll import: whether an import of entries in force
   * owes pay for a month, `YYYY-MM`. One whose rows all went into drafts that were there has no
   * entry of its own, and is not in force.
   */
  async hasEntryImport(db: TTx, companyId: string, salaryMonth: string): Promise<boolean> {
    const from = firstOfMonth(salaryMonth);
    const found = await db.journalEntry.findFirst({
      where: {
        companyId,
        status: { in: IN_FORCE },
        entryImport: { cancelledAt: null },
        documentDate: { gte: toDateColumn(from), lte: toDateColumn(lastOfMonth(from)) },
        lines: { some: OWES_PAY },
      },
      select: { id: true },
    });
    return found !== null;
  }
}
