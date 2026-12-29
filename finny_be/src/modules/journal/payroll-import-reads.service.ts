import {
  ADMIN_LIST_PAGE_SIZE,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EPermissionAction,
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
import { FileStorageService } from '../../storage/file-storage.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { findFirstMark } from './employee-posting-name.rules';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { IExcelFile } from './excel-response';
import { JournalAccessService, seesPayroll } from './journal-access.service';
import { IEntryViewOptions } from './journal-entry.view';
import { payrollImportErrors } from './payroll-import.errors';
import {
  PAYROLL_IMPORT_DETAIL_SELECT,
  PAYROLL_IMPORT_ENTRY_SELECT,
  PAYROLL_IMPORT_SELECT,
  toPayrollImport,
  toPayrollImportDetail,
  toPayrollImportEntry,
  toSalaryMonth,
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

/** Routes 8.1, 8.4, 8.5 and 8.9: the payroll imports of the working company (UC 4.16). */
@Injectable()
export class PayrollImportReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly storage: FileStorageService,
    private readonly auditLog: AuditLogService,
    private readonly postingNames: EmployeePostingNameService,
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
      this.readOptions(user, companyId),
    ]);
    const totals = await this.sumEntries(rows.map(({ id }) => id));
    return new PaginatedResult(
      rows.map((row) => toPayrollImport(row, totals.get(row.id) ?? 0, options)),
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
      this.readOptions(user, companyId),
    ]);
    if (row === null) {
      throw payrollImportErrors.notFound();
    }
    return toPayrollImport(row, totals.get(id) ?? 0, options);
  }

  /** Route 8.4. */
  async readDetail(user: IAuthUser, id: string): Promise<IPayrollImportDetail> {
    const companyId = workingCompanyOf(user);
    const [row, totals, options] = await Promise.all([
      this.prisma.payrollImport.findFirst({
        where: { id, companyId },
        select: PAYROLL_IMPORT_DETAIL_SELECT,
      }),
      this.sumEntries([id]),
      this.readOptions(user, companyId),
    ]);
    if (row === null) {
      throw payrollImportErrors.notFound();
    }
    return toPayrollImportDetail(row, totals.get(id) ?? 0, options);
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
      this.readOptions(user, companyId),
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

  /**
   * Route 8.5 (QT-82 i): the file as uploaded, for whoever may import or post. It holds everyone's
   * pay, so each time it is opened is logged (QT-59).
   */
  async openFile({ user, audit, path }: IPayrollImportRequest, id: string): Promise<IExcelFile> {
    const companyId = workingCompanyOf(user);
    await this.access.assertAnyCell(
      await this.access.read(user.id, companyId),
      [EPermissionAction.Create, EPermissionAction.Post],
      audit,
      path,
    );
    const row = await this.prisma.payrollImport.findFirst({
      where: { id, companyId },
      select: { salaryMonth: true, storedFile: { select: { storageKey: true, fileName: true } } },
    });
    if (row === null) {
      throw payrollImportErrors.notFound();
    }
    const { storageKey, fileName } = row.storedFile;
    const bytes = await this.storage.read(storageKey);
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(tx, audit, {
        action: EAuditAction.Export,
        objectType: EAuditObjectType.PayrollImport,
        module: EAuditModule.Fin13,
        objectId: id,
        companyId,
        after: { salaryMonth: toSalaryMonth(row.salaryMonth), fileName },
      }),
    );
    return { fileName, bytes };
  }

  private async readOptions(user: IAuthUser, companyId: string): Promise<IEntryViewOptions> {
    return { canSeePayroll: seesPayroll(await this.access.read(user.id, companyId)) };
  }

  /** The debit total of the entries of each import, whatever their status is by now. */
  private async sumEntries(importIds: readonly string[]): Promise<Map<string, number>> {
    const sums = await this.prisma.journalEntry.groupBy({
      by: ['payrollImportId'],
      where: { payrollImportId: { in: [...importIds] } },
      _sum: { totalAmount: true },
    });
    return new Map(
      sums.flatMap(({ payrollImportId, _sum: { totalAmount } }) =>
        payrollImportId === null ? [] : [[payrollImportId, totalAmount?.toNumber() ?? 0]],
      ),
    );
  }
}
