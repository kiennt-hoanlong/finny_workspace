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

/** A payroll import in force: one cancelled, or left without an entry, pays nobody. */
const PAYS_PEOPLE = {
  status: { not: PayrollImportStatus.CANCELLED },
  journalEntries: { some: { status: { in: IN_FORCE } } },
} satisfies Prisma.PayrollImportWhereInput;

/**
 * "Tháng này đã có lương nhập bù, kiểm để tránh ghi hai lần": the pay of a month may come from a
 * payroll file (UC 4.16) and from a file of entries (UC 4.17), and must not be written twice. It is
 * said on the pages of both imports, each time they are opened, and stops nothing.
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
      where: { companyId, salaryMonth: { in: [...months].map(toDateColumn) }, ...PAYS_PEOPLE },
      select: { id: true },
    });
    return found !== null;
  }

  /**
   * The other way round: whether an import of entries owes pay for the month of this payroll import.
   * One whose rows all went into drafts that were there has no entry of its own, and does not count.
   */
  async hasEntryImport(db: TTx, companyId: string, payrollImportId: string): Promise<boolean> {
    const payroll = await db.payrollImport.findFirst({
      where: { id: payrollImportId, companyId, ...PAYS_PEOPLE },
      select: { salaryMonth: true },
    });
    if (payroll === null) {
      return false;
    }
    const from = fromDateColumn(payroll.salaryMonth);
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
