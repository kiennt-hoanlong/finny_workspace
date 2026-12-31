import {
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  ECompanyStatus,
} from '@finny/shared';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { IRecordRemoval, StaleRecordService } from '../access-control/stale-record.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { employeeRefusal } from './employee.errors';
import { composeEmployeeCaller, IEmployeeCaller } from './employee.rules';

/** Employee records are those of the working company (QT-21 a), which a permitted caller has. */
export const workingCompanyOf = (user: IAuthUser): string => {
  if (user.activeCompanyId === null) {
    throw new ForbiddenException('No working company');
  }
  return user.activeCompanyId;
};

/** What the caller may do on the records of a company (QT-23.1, QT-21a, QT-44.2 g). */
@Injectable()
export class EmployeeAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly auditLog: AuditLogService,
    private readonly staleRecords: StaleRecordService,
  ) {}

  /**
   * R34 (QT-21): a record is reached from its own company only, and an attempt on one of another
   * company is logged as refused. Whoever holds a role there is told it does not exist: it opens
   * once they change the working company. Whoever holds none may not do it at all (mục 6 dòng 11).
   */
  async assertInCompany(
    companyId: string,
    id: string,
    audit: IAuditContext,
    path: string,
  ): Promise<void> {
    const record = await this.prisma.employee.findUnique({
      where: { id },
      select: { companyId: true },
    });
    if (record?.companyId === companyId) {
      return;
    }
    if (record) {
      await this.auditLog.recordRejection(audit, {
        path,
        attempted: 'reach an employee record of another company',
        reason: EAuditRejectionReason.MissingPermission,
        module: EAuditModule.Fin01Hr,
        objectType: EAuditObjectType.Employee,
        objectId: id,
        companyId: record.companyId,
      });
      if (!(await this.holdsRoleAt(audit.actorId, record.companyId))) {
        throw employeeRefusal.permissionDenied();
      }
    }
    throw new NotFoundException('Employee record not found');
  }

  private async holdsRoleAt(userId: string | null, companyId: string): Promise<boolean> {
    if (userId === null) {
      return false;
    }
    return (await this.prisma.userCompanyRole.count({ where: { userId, companyId } })) > 0;
  }

  /** `assertInCompany` for a write: a record deleted since the page read it says who did it. */
  async assertWritable(
    companyId: string,
    id: string,
    audit: IAuditContext,
    path: string,
  ): Promise<void> {
    try {
      await this.assertInCompany(companyId, id, audit, path);
    } catch (error) {
      if (!(error instanceof NotFoundException)) {
        throw error;
      }
      await this.refuseMissing(this.prisma, companyId, id, audit);
    }
  }

  /**
   * FIN-01 mục 6 dòng 7: a record of this company deleted since names who deleted it
   * (MSG-CHUNG-10). One that never was, or deleted at another company, is not found.
   */
  async refuseMissing(
    db: Prisma.TransactionClient,
    companyId: string,
    id: string,
    audit: IAuditContext,
  ): Promise<never> {
    const removal = await this.findRemoval(db, companyId, id, audit);
    if (!removal) {
      throw new NotFoundException('Employee record not found');
    }
    const { code } = removal.values;
    throw employeeRefusal.removed([typeof code === 'string' ? code : '', ...removal.mentions]);
  }

  /** The caller deleted it: "Xóa" pressed twice is done, not refused. */
  async isRemovedByCaller(
    db: Prisma.TransactionClient,
    companyId: string,
    id: string,
    audit: IAuditContext,
  ): Promise<boolean> {
    return (await this.findRemoval(db, companyId, id, audit))?.isOwn ?? false;
  }

  private findRemoval(
    db: Prisma.TransactionClient,
    companyId: string,
    id: string,
    audit: IAuditContext,
  ): Promise<IRecordRemoval | null> {
    const record = { objectType: EAuditObjectType.Employee, objectId: id, companyId };
    return this.staleRecords.describeRemoval(db, record, audit);
  }

  async findCaller(user: IAuthUser, companyId: string): Promise<IEmployeeCaller> {
    const [roles, held, isAdministrator, company] = await Promise.all([
      this.prisma.userCompanyRole.findMany({
        where: { userId: user.id, companyId },
        select: { role: true },
      }),
      this.permissions.findHeld(user.id, companyId),
      this.workingCompany.isAdministrator(user.id),
      this.prisma.company.findUnique({ where: { id: companyId }, select: { status: true } }),
    ]);
    return composeEmployeeCaller({
      callerId: user.id,
      roles: roles.map(({ role }) => role),
      held,
      isAdministrator,
      isCompanyActive: company?.status === ECompanyStatus.Active,
    });
  }
}
