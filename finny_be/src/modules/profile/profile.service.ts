import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  IProfileEmployment,
  IProfileRole,
  IWorkingCompany,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { CompanyStatus, LoginResult, SessionEndReason } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { IOpenSession, SessionsService } from '../sessions/sessions.service';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { normalizePhone, readDevice } from './profile.rules';
import { IMyProfileView } from './profile.view';

interface IEditable {
  phone: string | null;
  defaultCompanyId: string | null;
}

const toDateOnly = (date: Date | null): string | null => date?.toISOString().slice(0, 10) ?? null;

@Injectable()
export class ProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly auditLog: AuditLogService,
  ) {}

  async find(user: IAuthUser): Promise<IMyProfileView> {
    const [account, companies, employments, roles, sessions] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: user.id },
        select: { email: true, name: true, phone: true, defaultCompanyId: true },
      }),
      this.workingCompany.findSelectable(user.id),
      this.findEmployments(user.id),
      this.findRoles(user.id),
      this.sessions.findOpenOf(user.id),
    ]);
    if (!account) {
      throw new NotFoundException('User not found');
    }
    // A default company is chosen among the active ones only (QT-08 c).
    const selectableCompanies = companies.filter((company) => company.isActive);
    return {
      ...account,
      defaultCompanyId: this.keepSelectable(account.defaultCompanyId, selectableCompanies),
      selectableCompanies,
      previousLoginAt: await this.findPreviousLogin(user, sessions),
      employments,
      roles,
      sessions: sessions.map(({ userAgent, ...session }) => ({
        ...session,
        ...readDevice(userAgent),
        isCurrent: session.id === user.sessionId,
      })),
    };
  }

  /**
   * Saves the two fields a user may edit (UC 4.2 step 3). One statement both checks that the
   * default company is an active one the user holds a role at and writes, so a role taken away
   * at the same moment cannot leave a default company the user may not work in.
   */
  async update(
    user: IAuthUser,
    dto: UpdateMyProfileDto,
    audit: IAuditContext,
  ): Promise<IMyProfileView> {
    const after: IEditable = {
      phone: normalizePhone(dto.phone),
      defaultCompanyId: dto.defaultCompanyId,
    };
    await this.prisma.$transaction(async (tx) => {
      // Locked, so the audit line says what this save really replaced.
      const [before] = await tx.$queryRaw<IEditable[]>`
        SELECT "phone", "defaultCompanyId" FROM "users" WHERE "id" = ${user.id} FOR UPDATE`;
      const { count } = await tx.user.updateMany({
        where: {
          id: user.id,
          ...(after.defaultCompanyId === null
            ? {}
            : {
                companyRoles: {
                  some: {
                    companyId: after.defaultCompanyId,
                    company: { status: CompanyStatus.ACTIVE },
                  },
                },
              }),
        },
        data: after,
      });
      if (count === 0) {
        throw new AppException(
          HttpStatus.CONFLICT,
          EApiErrorCode.DefaultCompanyNotAllowed,
          'The default company must be an active company you hold a role at',
        );
      }
      await this.auditLog.record(tx, audit, {
        action: EAuditAction.Update,
        objectType: EAuditObjectType.User,
        module: EAuditModule.Fin01,
        objectId: user.id,
        companyId: null,
        relatedCompanyIds: await this.workingCompany.findRoleCompanyIds(tx, user.id),
        before: before ? { ...before } : null,
        after: { ...after },
      });
    });
    return this.find(user);
  }

  /** UC 4.2 step 4. The session in use is not ended here: that is logging out. */
  async endSession(user: IAuthUser, id: string, audit: IAuditContext): Promise<void> {
    if (id === user.sessionId) {
      throw new AppException(
        HttpStatus.CONFLICT,
        EApiErrorCode.CannotEndCurrentSession,
        'Log out to end the session in use',
      );
    }
    const reason = SessionEndReason.ENDED_BY_SELF;
    await this.prisma.$transaction(async (tx) => {
      const isEnded = await this.sessions.endOneOf(user.id, id, { reason, endedById: user.id }, tx);
      if (!isEnded) {
        // The same answer for a session of someone else: nothing tells them apart.
        throw new AppException(
          HttpStatus.NOT_FOUND,
          EApiErrorCode.SessionNotFound,
          'Session not found',
        );
      }
      await this.auditLog.record(tx, audit, {
        action: EAuditAction.Update,
        objectType: EAuditObjectType.Session,
        module: EAuditModule.Fin01,
        objectId: id,
        companyId: null,
        relatedCompanyIds: await this.workingCompany.findRoleCompanyIds(tx, user.id),
        after: { endReason: reason },
      });
    });
  }

  private keepSelectable(id: string | null, selectable: IWorkingCompany[]): string | null {
    return selectable.some((company) => company.id === id) ? id : null;
  }

  /**
   * The successful login before the one in use. A login writes its attempt and opens its session
   * in one transaction, so both carry the same moment: anything earlier is a previous login.
   */
  private async findPreviousLogin(user: IAuthUser, sessions: IOpenSession[]): Promise<Date | null> {
    const current = sessions.find((session) => session.id === user.sessionId);
    if (!current) {
      return null;
    }
    const previous = await this.prisma.loginAttempt.findFirst({
      where: {
        userId: user.id,
        result: LoginResult.SUCCESS,
        attemptedAt: { lt: current.startedAt },
      },
      orderBy: { attemptedAt: 'desc' },
      select: { attemptedAt: true },
    });
    return previous?.attemptedAt ?? null;
  }

  private async findEmployments(userId: string): Promise<IProfileEmployment[]> {
    const employees = await this.prisma.employee.findMany({
      where: { userId },
      orderBy: { company: { code: 'asc' } },
      select: {
        companyId: true,
        jobTitle: true,
        resignationDate: true,
        company: { select: { name: true } },
        department: { select: { name: true } },
        headOf: { orderBy: { code: 'asc' }, select: { name: true } },
      },
    });
    return employees.map(({ company, department, headOf, resignationDate, ...employee }) => ({
      ...employee,
      companyName: company.name,
      departmentName: department.name,
      headOf: headOf.map((headed) => headed.name),
      resignationDate: toDateOnly(resignationDate),
    }));
  }

  private async findRoles(userId: string): Promise<IProfileRole[]> {
    const roles = await this.prisma.userCompanyRole.findMany({
      where: { userId },
      orderBy: [{ company: { code: 'asc' } }, { role: 'asc' }],
      select: {
        companyId: true,
        role: true,
        company: { select: { name: true } },
        roleDefinition: { select: { displayName: true } },
      },
    });
    return roles.map(({ company, roleDefinition, ...role }) => ({
      ...role,
      companyName: company.name,
      roleName: roleDefinition.displayName,
    }));
  }
}
