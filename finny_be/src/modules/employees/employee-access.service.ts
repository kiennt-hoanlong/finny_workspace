import {
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  ECompanyStatus,
} from '@finny/shared';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { WorkingCompanyService } from '../auth/working-company.service';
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
  ) {}

  /**
   * R34 (QT-21): a record is reached from its own company only. One of another company answers as
   * one that does not exist, so nothing of it shows, and the attempt is logged as refused.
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
    }
    throw new NotFoundException('Employee record not found');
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
