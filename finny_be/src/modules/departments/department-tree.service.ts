import {
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EDepartmentStatus,
  ICodedRef,
  IDepartmentFormOptions,
  IDepartmentHeadOption,
  IDepartmentTree,
  IRecordHistoryEntry,
} from '@finny/shared';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { EmployeeStatus } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { collectSubtree, orderDepthFirst } from '../../common/rules/tree';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import { composePageViewer, RecordHistoryService } from '../audit-log/record-history.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { DepartmentVersionsService } from './department-versions.service';
import { computeDepartmentActions, computeHrWriteRights, IHrWriteRights } from './department.rules';
import { DEPARTMENT_SELECT, toDepartment } from './department.view';

/** Departments are always those of the working company (QT-17 a), which a permitted caller has. */
export const workingCompanyOf = (user: IAuthUser): string => {
  if (user.activeCompanyId === null) {
    throw new ForbiddenException('No working company');
  }
  return user.activeCompanyId;
};

/**
 * What "Phòng ban" shows (FIN-01 UC 4.7, steps 1 and 7): the tree of the working company to
 * anyone with View of the FIN-01-HR row there, and what the caller may do with each row.
 */
@Injectable()
export class DepartmentTreeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly history: RecordHistoryService,
    private readonly versions: DepartmentVersionsService,
  ) {}

  /** Step 1: depth first, by code within each level; only working records are counted. */
  async findTree(user: IAuthUser): Promise<IDepartmentTree> {
    const companyId = workingCompanyOf(user);
    const [departments, counts, rights] = await Promise.all([
      this.prisma.department.findMany({
        where: { companyId },
        orderBy: { code: 'asc' },
        select: DEPARTMENT_SELECT,
      }),
      this.prisma.employee.groupBy({
        by: ['departmentId'],
        where: { companyId, status: EmployeeStatus.ACTIVE },
        _count: { _all: true },
      }),
      this.findRights(user),
    ]);
    const countOf = new Map(counts.map((row) => [row.departmentId, row._count._all]));
    return {
      rows: orderDepthFirst(departments).map(({ node, depth }) => ({
        ...toDepartment(node),
        depth,
        activeEmployeeCount: countOf.get(node.id) ?? 0,
        actions: computeDepartmentActions(rights, node.status),
      })),
      canCreate: rights.canCreate,
    };
  }

  /** The Add dialog: active parents (QT-20 d) and the people who may head a department. */
  async findCreateOptions(user: IAuthUser): Promise<IDepartmentFormOptions> {
    const companyId = workingCompanyOf(user);
    return {
      parents: await this.findParents(companyId, null),
      heads: await this.findHeads(companyId, user.id, null),
    };
  }

  /**
   * The Edit dialog: active parents other than this department and those below it (QT-17 c);
   * the head named now always stays offered (QT-17 f). Who deleted the department meanwhile is
   * told only to a caller who may edit one (MSG-CHUNG-10).
   */
  async findEditOptions(
    user: IAuthUser,
    id: string,
    audit: IAuditContext,
  ): Promise<IDepartmentFormOptions> {
    const companyId = workingCompanyOf(user);
    const department = await this.prisma.department.findFirst({
      where: { id, companyId },
      select: { head: { select: { id: true } } },
    });
    if (!department) {
      if ((await this.findRights(user)).canUpdate) {
        await this.versions.refuseMissing(this.prisma, companyId, id, audit);
      }
      throw new NotFoundException('Department not found');
    }
    return {
      parents: await this.findParents(companyId, id),
      heads: await this.findHeads(companyId, user.id, department.head?.id ?? null),
    };
  }

  async findHistory(
    user: IAuthUser,
    id: string,
    query: RecordHistoryQueryDto,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    const found = await this.prisma.department.count({
      where: { id, companyId: workingCompanyOf(user) },
    });
    if (found === 0) {
      throw new NotFoundException('Department not found');
    }
    return this.history.findPage(
      { objectType: EAuditObjectType.Department, id },
      query,
      composePageViewer(user, EAuditModule.Fin01Hr),
    );
  }

  async findRights(user: IAuthUser): Promise<IHrWriteRights> {
    const [held, isAdministrator, working] = await Promise.all([
      this.permissions.findHeld(user.id, user.activeCompanyId),
      this.workingCompany.isAdministrator(user.id),
      this.workingCompany.findById(user.activeCompanyId),
    ]);
    return computeHrWriteRights({
      held,
      isAdministrator,
      isWorkingCompanyActive: working?.isActive === true,
    });
  }

  private async findParents(companyId: string, editedId: string | null): Promise<ICodedRef[]> {
    const departments = await this.prisma.department.findMany({
      where: { companyId },
      orderBy: { code: 'asc' },
      select: { id: true, code: true, name: true, parentId: true, status: true },
    });
    const below =
      editedId === null
        ? new Set<string>()
        : collectSubtree(editedId, new Map(departments.map(({ id, parentId }) => [id, parentId])));
    return departments
      .filter(({ id, status }) => status === EDepartmentStatus.Active && !below.has(id))
      .map(({ id, code, name }) => ({ id, code, name }));
  }

  /**
   * QT-17 d, g and QT-43.7 b: working records of the company without a last working day, linked to an
   * active account, not the caller's. A temporary lock does not count (B6-1). `keepId` is the head
   * named now, kept in any case.
   */
  private async findHeads(
    companyId: string,
    callerId: string,
    keepId: string | null,
  ): Promise<IDepartmentHeadOption[]> {
    const employees = await this.prisma.employee.findMany({
      where: {
        companyId,
        OR: [
          {
            status: EmployeeStatus.ACTIVE,
            resignationDate: null,
            user: ACTIVE_USER_WHERE,
            NOT: { userId: callerId },
          },
          ...(keepId === null ? [] : [{ id: keepId }]),
        ],
      },
      orderBy: [{ fullName: 'asc' }, { code: 'asc' }],
      select: {
        id: true,
        code: true,
        fullName: true,
        user: {
          select: {
            companyRoles: {
              where: { companyId, role: ECompanyRole.Manager },
              select: { role: true },
            },
          },
        },
      },
    });
    return employees.map(({ id, code, fullName, user }) => ({
      employeeId: id,
      employeeCode: code,
      name: fullName,
      isManager: (user?.companyRoles.length ?? 0) > 0,
    }));
  }
}
