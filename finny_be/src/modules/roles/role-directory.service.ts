import {
  EAssignBlock,
  ECompanyRole,
  ECompanyStatus,
  EDepartmentStatus,
  EEmployeeStatus,
  ICompanyRoles,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { UserStatus } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../common/rules/company-name';
import { PrismaService } from '../../database/prisma.service';
import { listRoleOptions } from './role-assignment.rules';
import { RoleCompanyAccessService } from './role-company-access.service';
import { findRoleNames } from './role-names';

/**
 * The "Vai trò theo pháp nhân" part of the user page (FIN-01 UC 4.9 step 1, UC 4.10): one block
 * per company where the caller holds the View cell of FIN-01, with what the caller may do there.
 * An inactive company shows only when the person still holds roles there.
 */
@Injectable()
export class RoleDirectoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: RoleCompanyAccessService,
  ) {}

  async findCompanyRoles(user: IAuthUser, subjectId: string): Promise<ICompanyRoles[]> {
    const subject = await this.prisma.user.findUnique({
      where: { id: subjectId },
      select: { status: true },
    });
    if (!subject) {
      throw new NotFoundException('User not found');
    }
    const [held, companies, dualRoleCompanies, headed, names, workingRecords] = await Promise.all([
      this.prisma.userCompanyRole.findMany({
        where: { userId: subjectId },
        orderBy: { roleDefinition: { sortOrder: 'asc' } },
        select: {
          companyId: true,
          role: true,
          assignedAt: true,
          assignedBy: { select: { name: true } },
        },
      }),
      this.access.findViewedCompanies(user.id),
      this.prisma.company.findMany({ where: { allowDualRoles: true }, select: { id: true } }),
      this.prisma.department.findMany({
        where: { headUserId: subjectId, status: EDepartmentStatus.Active },
        orderBy: { code: 'asc' },
        select: { companyId: true, name: true },
      }),
      findRoleNames(this.prisma),
      this.prisma.employee.count({
        where: { userId: subjectId, status: EEmployeeStatus.Active },
      }),
    ]);
    const blocks: ICompanyRoles[] = [];
    // One after the other: each company asks for the caller's cells there.
    for (const company of companies) {
      const rolesHere = held.filter(({ companyId }) => companyId === company.id);
      const isActive = company.status === ECompanyStatus.Active;
      if (!isActive && rolesHere.length === 0) {
        continue;
      }
      const canChange = isActive && (await this.access.canChange(user.id, company.id));
      const assignBlock = this.findAssignBlock({
        isSelf: subjectId === user.id,
        isLocked: subject.status === UserStatus.LOCKED,
        isActive,
        canChange,
      });
      blocks.push({
        companyId: company.id,
        companyCode: company.code,
        companyName: displayCompanyName(company),
        isCompanyActive: isActive,
        isDualRoleAllowed: company.allowDualRoles,
        roles: rolesHere.map(({ role, assignedAt, assignedBy }) => ({
          role,
          name: names.get(role) ?? role,
          assignedByName: assignedBy?.name ?? null,
          assignedAt: assignedAt.toISOString(),
          headOfDepartmentNames:
            role === ECompanyRole.Manager
              ? headed.filter(({ companyId }) => companyId === company.id).map(({ name }) => name)
              : [],
          canRemove: canChange,
        })),
        options:
          assignBlock === null
            ? listRoleOptions({
                companyId: company.id,
                isDualRoleAllowed: company.allowDualRoles,
                dualRoleCompanyIds: dualRoleCompanies.map(({ id }) => id),
                held,
                hasWorkingRecord: workingRecords > 0,
              }).map((option) => ({ ...option, name: names.get(option.role) ?? option.role }))
            : [],
        assignBlock,
      });
    }
    return blocks;
  }

  private findAssignBlock(state: {
    isSelf: boolean;
    isLocked: boolean;
    isActive: boolean;
    canChange: boolean;
  }): EAssignBlock | null {
    if (!state.isActive) {
      return EAssignBlock.CompanyInactive;
    }
    if (!state.canChange) {
      return EAssignBlock.NoPermission;
    }
    if (state.isSelf) {
      return EAssignBlock.Self;
    }
    return state.isLocked ? EAssignBlock.UserLocked : null;
  }
}
