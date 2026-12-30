import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EAuditRejectionReason,
  ECompanyRole,
  EPermissionAction,
  hasPermission,
  TPermissionCode,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { canSeePayroll } from './journal-payroll.rules';

/** What the caller may do with the entries of the company they work in. */
export interface IJournalAccess {
  /** The cells their roles switch on there (FIN-01 QT-26 a). */
  held: readonly string[];
  roles: readonly ECompanyRole[];
}

/** Who asks, and the route, for the log of a refusal. */
export interface IJournalRequest {
  user: IAuthUser;
  audit: IAuditContext;
  path: string;
}

/** Whether the caller holds a cell of FIN-13, with its View (FIN-01 QT-26 c). */
export const holdsJournalCell = (access: IJournalAccess, action: EPermissionAction): boolean =>
  hasPermission(access.held, EAuditModule.Fin13, action);

/** QT-59 d: whether the caller sees what each person is paid. */
export const seesPayroll = (access: IJournalAccess): boolean => canSeePayroll(access.roles);

/**
 * FIN-02 QT-89 a, M-13: "Xuất sang MISA" is "Xuất dữ liệu" of FIN-02, and so is "Chốt version MISA"
 * (UC 4.19). The file holds the whole journal, pay included, and nothing in it can be hidden: both
 * also ask for "Xem" of FIN-13 and for a role that sees pay.
 */
export const canExportMisa = (access: IJournalAccess): boolean =>
  hasPermission(access.held, EAuditModule.Fin02, EPermissionAction.Export) &&
  holdsJournalCell(access, EPermissionAction.View) &&
  seesPayroll(access);

/**
 * The cells and roles of the caller at the company of the books, read on every request like the
 * guard reads them. The guard checks one cell per route; what a route needs beyond it (one cell of
 * several, a second cell for "Lưu và ghi sổ", the buttons of a page) is checked here.
 */
@Injectable()
export class JournalAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
  ) {}

  async read(userId: string, companyId: string): Promise<IJournalAccess> {
    const [held, roles] = await Promise.all([
      this.permissions.findHeld(userId, companyId),
      this.prisma.userCompanyRole.findMany({
        where: { userId, companyId },
        select: { role: true },
      }),
    ]);
    return { held, roles: roles.map(({ role }) => role) };
  }

  /**
   * Refuses, and logs the refusal as the guard does (FIN-01 QT-34 h), unless the caller holds one
   * of the cells. The first cell names what was tried.
   */
  async assertAnyCell(
    access: IJournalAccess,
    actions: readonly [EPermissionAction, ...EPermissionAction[]],
    audit: IAuditContext,
    path: string,
  ): Promise<void> {
    if (actions.some((action) => holdsJournalCell(access, action))) {
      return;
    }
    throw await this.composeRefusal(
      audit,
      { path, attempted: composePermissionCode(EAuditModule.Fin13, actions[0]) },
      'You do not have permission to do this',
    );
  }

  /**
   * Refuses, and logs it as `assertAnyCell` does, whoever may not see what people are paid: for a
   * view that cannot leave it out (QT-59 d).
   */
  async assertSeesPayroll(
    access: IJournalAccess,
    audit: IAuditContext,
    path: string,
  ): Promise<void> {
    if (seesPayroll(access)) {
      return;
    }
    throw await this.composeRefusal(
      audit,
      { path, attempted: composePermissionCode(EAuditModule.Fin13, EPermissionAction.View) },
      'This says what people are paid, which you may not see',
    );
  }

  /**
   * What the guard of the routes of the MISA version does not check: it asks for "Xuất dữ liệu" of
   * FIN-02 only (`canExportMisa`). Refuses and logs as `assertAnyCell` does. Answers the working
   * company.
   */
  async assertMayExportMisa({ user, audit, path }: IJournalRequest): Promise<string> {
    const companyId = workingCompanyOf(user);
    if (canExportMisa(await this.read(user.id, companyId))) {
      return companyId;
    }
    throw await this.composeRefusal(
      audit,
      { path, attempted: composePermissionCode(EAuditModule.Fin02, EPermissionAction.Export) },
      'This takes the whole journal, pay included, which you may not see',
    );
  }

  private async composeRefusal(
    audit: IAuditContext,
    tried: { path: string; attempted: TPermissionCode },
    message: string,
  ): Promise<AppException> {
    await this.auditLog.recordRejection(audit, {
      ...tried,
      reason: EAuditRejectionReason.MissingPermission,
      module: EAuditModule.Fin13,
    });
    return new AppException(HttpStatus.FORBIDDEN, EApiErrorCode.PermissionDenied, message);
  }
}
