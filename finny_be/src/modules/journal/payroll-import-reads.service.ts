import {
  ADMIN_LIST_PAGE_SIZE,
  EJournalEntryStatus,
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntry,
  IPayrollImportEntryListQuery,
  IPayrollImportListQuery,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { findFirstMark } from './employee-posting-name.rules';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { EntryImportPayrollService } from './entry-import-payroll.service';
import { JournalAccessService, seesPayroll } from './journal-access.service';
import { IEntryViewOptions } from './journal-entry.view';
import { findEntryMarks } from './payroll-import-mark.rules';
import { PayrollImportMarksService } from './payroll-import-marks.service';
import { payrollImportErrors } from './payroll-import.errors';
import {
  IPayrollEntryTotals,
  PAYROLL_IMPORT_DETAIL_SELECT,
  PAYROLL_IMPORT_ENTRY_SELECT,
  PAYROLL_IMPORT_SELECT,
  toPayrollImport,
  toPayrollImportDetail,
  toPayrollImportEntry,
} from './payroll-import.view';

/** Who asks, and the route, for the log of a refusal. */
export interface IPayrollImportRequest {
  user: IAuthUser;
  audit: IAuditContext;
  path: string;
}

const pageOf = (page: number) => ({
  skip: (page - 1) * ADMIN_LIST_PAGE_SIZE,
  take: ADMIN_LIST_PAGE_SIZE,
});

/** Of an import that took nobody in, or whose drafts were all deleted. */
const NO_ENTRY: IPayrollEntryTotals = { entryCount: 0, draftCount: 0, totalAmount: 0 };

/** Routes 8.1, 8.4 and 8.9: the payroll imports of the working company (UC 4.16). */
@Injectable()
export class PayrollImportReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly marks: PayrollImportMarksService,
    private readonly postingNames: EmployeePostingNameService,
    private readonly repeatedPay: EntryImportPayrollService,
  ) {}

  /** Route 8.1: newest first. */
  async list(
    user: IAuthUser,
    { page = 1 }: IPayrollImportListQuery,
  ): Promise<PaginatedResult<IPayrollImport>> {
    const companyId = workingCompanyOf(user);
    const [rows, total, options] = await Promise.all([
      this.prisma.payrollImport.findMany({
        where: { companyId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...pageOf(page),
        select: PAYROLL_IMPORT_SELECT,
      }),
      this.prisma.payrollImport.count({ where: { companyId } }),
      this.readOptions(user.id, companyId),
    ]);
    const totals = await this.sumEntries(rows.map(({ id }) => id));
    return new PaginatedResult(
      rows.map((row) => toPayrollImport(row, totals.get(row.id) ?? NO_ENTRY, options)),
      total,
      { page, limit: ADMIN_LIST_PAGE_SIZE },
    );
  }

  /** An import as every command answers it. */
  async readView(user: IAuthUser, id: string): Promise<IPayrollImport> {
    const companyId = workingCompanyOf(user);
    const [row, totals, options] = await Promise.all([
      this.prisma.payrollImport.findFirst({
        where: { id, companyId },
        select: PAYROLL_IMPORT_SELECT,
      }),
      this.sumEntries([id]),
      this.readOptions(user.id, companyId),
    ]);
    if (row === null) {
      throw payrollImportErrors.notFound();
    }
    return toPayrollImport(row, totals.get(id) ?? NO_ENTRY, options);
  }

  /** Route 8.4. */
  async readDetail(user: IAuthUser, id: string): Promise<IPayrollImportDetail> {
    const companyId = workingCompanyOf(user);
    const [row, totals, marks, entryRows, hasEntryImport, options] = await Promise.all([
      this.prisma.payrollImport.findFirst({
        where: { id, companyId },
        select: PAYROLL_IMPORT_DETAIL_SELECT,
      }),
      this.sumEntries([id]),
      this.marks.read(this.prisma, companyId, id),
      this.prisma.payrollImportRow.findMany({
        where: { payrollImport: { id, companyId }, journalEntryId: { not: null } },
        select: { amounts: true },
      }),
      this.repeatedPay.hasEntryImport(this.prisma, companyId, id),
      this.readOptions(user.id, companyId),
    ]);
    if (row === null) {
      throw payrollImportErrors.notFound();
    }
    return toPayrollImportDetail(
      row,
      {
        totals: totals.get(id) ?? NO_ENTRY,
        marks: findEntryMarks(marks),
        entryRows,
        hasEntryImport,
      },
      options,
    );
  }

  /** Route 8.9: by employee code, the order the numbers are given in. */
  async listEntries(
    user: IAuthUser,
    id: string,
    { page = 1 }: IPayrollImportEntryListQuery,
  ): Promise<PaginatedResult<IPayrollImportEntry>> {
    const companyId = workingCompanyOf(user);
    const found = await this.prisma.payrollImport.count({ where: { id, companyId } });
    if (found === 0) {
      throw payrollImportErrors.notFound();
    }
    const where = { companyId, payrollImportId: id };
    const [rows, total, options] = await Promise.all([
      this.prisma.journalEntry.findMany({
        where,
        orderBy: { payrollEmployee: { code: 'asc' } },
        ...pageOf(page),
        select: PAYROLL_IMPORT_ENTRY_SELECT,
      }),
      this.prisma.journalEntry.count({ where }),
      this.readOptions(user.id, companyId),
    ]);
    const posted = await this.postingNames.asPosted(
      this.prisma,
      rows.flatMap(({ id: entryId, postedAt, payrollEmployee, lines }) => {
        const mark = findFirstMark(lines, payrollEmployee?.id ?? null);
        return postedAt === null || mark === null
          ? []
          : [{ entryId, employee: payrollEmployee, ...mark }];
      }),
    );
    const employeeOf = new Map(posted.map(({ entryId, employee }) => [entryId, employee]));
    return new PaginatedResult(
      rows.map((row) =>
        toPayrollImportEntry(
          { ...row, payrollEmployee: employeeOf.get(row.id) ?? row.payrollEmployee },
          options,
        ),
      ),
      total,
      { page, limit: ADMIN_LIST_PAGE_SIZE },
    );
  }

  /** QT-59 d: whether they see what each person is paid. */
  async readOptions(userId: string, companyId: string): Promise<IEntryViewOptions> {
    return { canSeePayroll: seesPayroll(await this.access.read(userId, companyId)) };
  }

  /** By import id: every entry counts, whatever its status is by now. */
  private async sumEntries(
    importIds: readonly string[],
  ): Promise<Map<string, IPayrollEntryTotals>> {
    const groups = await this.prisma.journalEntry.groupBy({
      by: ['payrollImportId', 'status'],
      where: { payrollImportId: { in: [...importIds] } },
      _count: { _all: true },
      _sum: { totalAmount: true },
    });
    const totals = new Map<string, IPayrollEntryTotals>();
    for (const { payrollImportId, status, _count: count, _sum: sum } of groups) {
      if (payrollImportId === null) continue;
      const { entryCount, draftCount, totalAmount } = totals.get(payrollImportId) ?? NO_ENTRY;
      totals.set(payrollImportId, {
        entryCount: entryCount + count._all,
        draftCount: draftCount + (status === EJournalEntryStatus.Draft ? count._all : 0),
        totalAmount: totalAmount + (sum.totalAmount?.toNumber() ?? 0),
      });
    }
    return totals;
  }
}
