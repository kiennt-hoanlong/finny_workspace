import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  EDepartmentStatus,
  EEmployeeStatus,
  EPayrollRequestStatus,
  IEmployeeDetail,
  IEmployeeFormOptions,
  IEmployeeListActions,
  IEmployeeListRow,
  IPayrollRequestSummary,
  IRecordHistoryEntry,
  IRevealedEmployeeField,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { escapeLikePattern } from '../../database/prisma-filters';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import { RecordHistoryService } from '../audit-log/record-history.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { ListEmployeesQueryDto } from './dto/list-employees-query.dto';
import { RevealEmployeeFieldDto } from './dto/reveal-employee-field.dto';
import { EmployeeAccessService, workingCompanyOf } from './employee-access.service';
import { composeEmployeeListWhere } from './employee-list.rules';
import { employeeRefusal } from './employee.errors';
import { computeEmployeeActions, computePayrollRequestHint } from './employee.rules';
import {
  EMPLOYEE_SELECT,
  TEmployeeRow,
  toCalendarDate,
  toEmployeeDetail,
  toEmployeeListRow,
} from './employee.view';

/** The request that waits on a record, as the record shows it (Đ1a). */
export const findPending = async (
  db: Prisma.TransactionClient | PrismaService,
  employeeId: string,
): Promise<IPayrollRequestSummary | null> => {
  const pending = await db.payrollAccountRequest.findFirst({
    where: { employeeId, status: EPayrollRequestStatus.Pending },
    select: {
      id: true,
      kind: true,
      submittedAt: true,
      confirmerRole: true,
      submittedBy: { select: { name: true } },
    },
  });
  return (
    pending && {
      id: pending.id,
      kind: pending.kind,
      submittedAt: pending.submittedAt.toISOString(),
      submittedBy: pending.submittedBy.name,
      confirmerRole: pending.confirmerRole,
    }
  );
};

/**
 * What "Nhân viên" shows (FIN-01 UC 4.8, step 1, 2a to 2c): the records of the working company to
 * anyone with View of the FIN-01-HR row there, the personal numbers masked; "Hiện" for HR and the
 * chief accountant only, each time logged (QT-21a).
 */
@Injectable()
export class EmployeeReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: EmployeeAccessService,
    private readonly cipher: PiiCipherService,
    private readonly auditLog: AuditLogService,
    private readonly history: RecordHistoryService,
  ) {}

  /** Bảng 3.8: paged by 50, by code; the search ignores case and accents. */
  async findPage(
    user: IAuthUser,
    query: ListEmployeesQueryDto,
  ): Promise<PaginatedResult<IEmployeeListRow>> {
    const companyId = workingCompanyOf(user);
    const term = query.q?.trim();
    const matching = term ? await this.findMatchingIds(companyId, term) : null;
    const where = composeEmployeeListWhere(companyId, query, matching);
    const [rows, total] = await Promise.all([
      this.prisma.employee.findMany({
        where,
        // `id` breaks ties so a page never repeats or skips a row (codes differ only by case).
        orderBy: [{ code: 'asc' }, { id: 'asc' }],
        skip: query.skip,
        take: query.limit,
        select: EMPLOYEE_SELECT,
      }),
      this.prisma.employee.count({ where }),
    ]);
    return new PaginatedResult(
      rows.map((row) => toEmployeeListRow(row as TEmployeeRow)),
      total,
      query,
    );
  }

  /** 2a: whether "Thêm nhân viên" shows. */
  async findListActions(user: IAuthUser): Promise<IEmployeeListActions> {
    const caller = await this.access.findCaller(user, workingCompanyOf(user));
    return { canCreate: caller.canCreate };
  }

  /** "anh" finds "Ánh": both sides lose their accents and case (extension `unaccent`). */
  private async findMatchingIds(companyId: string, term: string): Promise<string[]> {
    const pattern = `%${escapeLikePattern(term)}%`;
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "employees"
      WHERE "companyId" = ${companyId}
        AND (unaccent(lower("code")) LIKE unaccent(lower(${pattern}))
             OR unaccent(lower("fullName")) LIKE unaccent(lower(${pattern})))`;
    return rows.map(({ id }) => id);
  }

  async findOne(user: IAuthUser, id: string, audit?: IAuditContext): Promise<IEmployeeDetail> {
    const companyId = workingCompanyOf(user);
    if (audit) {
      await this.access.assertInCompany(companyId, id, audit, `/employees/${id}`);
    }
    const [row, caller, pending] = await Promise.all([
      this.prisma.employee.findFirst({
        where: { id, companyId },
        select: {
          ...EMPLOYEE_SELECT,
          user: { select: { ...EMPLOYEE_SELECT.user.select, status: true } },
        },
      }),
      this.access.findCaller(user, companyId),
      findPending(this.prisma, id),
    ]);
    if (!row) {
      throw new NotFoundException('Employee record not found');
    }
    const record = row as TEmployeeRow;
    return {
      ...toEmployeeDetail(record, (stored) => this.cipher.decrypt(stored), pending),
      payrollRequestHint: computePayrollRequestHint({
        status: record.status,
        isLinked: row.user !== null,
        canSignIn: row.user?.status === UserStatus.ACTIVE,
      }),
      actions: computeEmployeeActions(caller, {
        status: record.status,
        resignationDate: toCalendarDate(record.resignationDate),
        rehireDate: toCalendarDate(record.rehireDate),
      }),
    };
  }

  /**
   * "Hiện" (QT-21a d f): the full number for HR or the chief accountant at the record's company,
   * one audit line each time. Anyone else is refused, and the refusal is logged.
   */
  async reveal(
    user: IAuthUser,
    id: string,
    { field }: RevealEmployeeFieldDto,
    audit: IAuditContext,
  ): Promise<IRevealedEmployeeField> {
    const companyId = workingCompanyOf(user);
    await this.access.assertInCompany(companyId, id, audit, `/employees/${id}/reveal`);
    const caller = await this.access.findCaller(user, companyId);
    if (!caller.canReveal) {
      await this.auditLog.recordRejection(audit, {
        path: `/employees/${id}/reveal`,
        attempted: `reveal ${field}`,
        reason: EAuditRejectionReason.MissingPermission,
        module: EAuditModule.Fin01Hr,
        objectType: EAuditObjectType.Employee,
        objectId: id,
        companyId,
      });
      throw employeeRefusal.permissionDenied();
    }
    const stored = await this.prisma.employee.findUniqueOrThrow({
      where: { id },
      select: { [field]: true },
    });
    const value = stored[field];
    if (typeof value !== 'string') {
      throw new NotFoundException('The number is empty');
    }
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(tx, audit, {
        action: EAuditAction.Reveal,
        objectType: EAuditObjectType.Employee,
        module: EAuditModule.Fin01Hr,
        objectId: id,
        companyId,
        after: { field },
      }),
    );
    return { field, value: this.cipher.decrypt(value) };
  }

  /**
   * The add form: active departments, working records, active accounts of the group (QT-21k) that no
   * record of the company is linked to (5c). The edit form adds the account of its own record.
   */
  async findFormOptions(user: IAuthUser): Promise<IEmployeeFormOptions> {
    const companyId = workingCompanyOf(user);
    const [departments, managers, users, banks] = await Promise.all([
      this.prisma.department.findMany({
        where: { companyId, status: EDepartmentStatus.Active },
        orderBy: { code: 'asc' },
        select: { id: true, code: true, name: true },
      }),
      this.prisma.employee.findMany({
        where: { companyId, status: EEmployeeStatus.Active },
        orderBy: { code: 'asc' },
        select: { id: true, code: true, fullName: true },
      }),
      this.prisma.user.findMany({
        where: { ...ACTIVE_USER_WHERE, employees: { none: { companyId } } },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, email: true },
      }),
      this.prisma.bank.findMany({
        orderBy: { shortName: 'asc' },
        select: { id: true, code: true, shortName: true },
      }),
    ]);
    return {
      departments,
      managers: managers.map(({ id, code, fullName }) => ({ id, code, name: fullName })),
      users,
      banks: banks.map(({ id, code, shortName }) => ({ id, code, name: shortName })),
    };
  }

  async findHistory(
    user: IAuthUser,
    id: string,
    query: RecordHistoryQueryDto,
    audit: IAuditContext,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    await this.access.assertInCompany(
      workingCompanyOf(user),
      id,
      audit,
      `/employees/${id}/history`,
    );
    return this.history.findPage({ objectType: EAuditObjectType.Employee, id }, query);
  }
}
