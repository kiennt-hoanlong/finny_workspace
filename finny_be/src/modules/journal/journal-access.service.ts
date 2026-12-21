import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EAuditRejectionReason,
  ECompanyRole,
  EPermissionAction,
  hasPermission,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { canSeePayroll } from './journal-payroll.rules';

/** What the caller may do with the entries of the company they work in. */
export interface IJournalAccess {
  /** The cells their roles switch on there (FIN-01 QT-26 a). */
  held: readonly string[];
  roles: readonly ECompanyRole[];
}

/** Whether the caller holds a cell of FIN-13, with its View (FIN-01 QT-26 c). */
export const holdsJournalCell = (access: IJournalAccess, action: EPermissionAction): boolean =>
  hasPermission(access.held, EAuditModule.Fin13, action);

/** QT-59 d: whether the caller sees what each person is paid. */
export const seesPayroll = (access: IJournalAccess): boolean => canSeePayroll(access.roles);

/**
 * FIN-02 QT-89 a, M-13: "Xuất sang MISA" is "Xuất dữ liệu" of FIN-02. The file holds the whole
 * journal, pay included, and nothing in it can be hidden: it also asks for "Xem" of FIN-13 and for
 * a role that sees pay.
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
    await this.auditLog.recordRejection(audit, {
      path,
      attempted: composePermissionCode(EAuditModule.Fin13, actions[0]),
      reason: EAuditRejectionReason.MissingPermission,
      module: EAuditModule.Fin13,
    });
    throw new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.PermissionDenied,
      'You do not have permission to do this',
    );
  }
}
