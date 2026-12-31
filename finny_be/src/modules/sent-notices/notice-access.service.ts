import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EAuditRejectionReason,
  EPermissionAction,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { KINDS_SHOWN_TO_RESOLVERS_ONLY } from '../notifications/notice-visibility';

const VIEW = composePermissionCode(EAuditModule.Fin04, EPermissionAction.View);
const UPDATE = composePermissionCode(EAuditModule.Fin04, EPermissionAction.Update);
const RESOLVE = composePermissionCode(EAuditModule.Fin13, EPermissionAction.ConfirmDifference);

/** What a viewer may see and send again, by company (FIN-04 "Quyền xem thông báo và gửi lại"). */
export interface INoticeReach {
  /** The companies where the viewer holds View of FIN-04: never empty. */
  viewableIds: ReadonlySet<string>;
  /** Of those, the ones where the viewer holds Update too. */
  resendableIds: ReadonlySet<string>;
  /** The notices the viewer sees: of those companies, and of no company. */
  where: Prisma.NoticeWhereInput;
}

/**
 * Who sees which notice. A viewer sees the notices of every company where a role they hold gives
 * View of FIN-04, not only of the working company, and the notices of no company. Sending again
 * needs Update at the company of the notice; at any company for a notice of none.
 */
@Injectable()
export class NoticeAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** Refuses, and logs the refusal as the access guard does, when the viewer sees no company. */
  async findReach(userId: string, audit: IAuditContext, path: string): Promise<INoticeReach> {
    const [viewable, updatable, resolvable] = await Promise.all(
      [VIEW, UPDATE, RESOLVE].map(async (code) => {
        const byUser = await this.permissions.findCompaniesWithCell(this.prisma, [userId], code);
        return byUser.get(userId) ?? new Set<string>();
      }),
    );
    if (!viewable || viewable.size === 0) {
      return this.refuse(audit, path, VIEW);
    }
    const viewableIds = [...viewable];
    const hidden = [...KINDS_SHOWN_TO_RESOLVERS_ONLY];
    return {
      viewableIds: viewable,
      resendableIds: new Set(viewableIds.filter((id) => updatable?.has(id))),
      where: {
        OR: [{ companyId: { in: viewableIds } }, { companyId: null }],
        ...(hidden.length === 0
          ? {}
          : {
              AND: [
                {
                  OR: [{ kind: { notIn: hidden } }, { companyId: { in: [...(resolvable ?? [])] } }],
                },
              ],
            }),
      },
    };
  }

  /** Whether the viewer may send this notice again, were it failed. */
  canResend({ resendableIds }: INoticeReach, companyId: string | null): boolean {
    return companyId === null ? resendableIds.size > 0 : resendableIds.has(companyId);
  }

  /** E4: a request to send again a notice the caller may not, made past the screen. */
  refuseResend(audit: IAuditContext, path: string): Promise<never> {
    return this.refuse(audit, path, UPDATE);
  }

  private async refuse(audit: IAuditContext, path: string, attempted: string): Promise<never> {
    await this.auditLog.recordRejection(audit, {
      path,
      attempted,
      reason: EAuditRejectionReason.MissingPermission,
      module: EAuditModule.Fin04,
    });
    throw new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.PermissionDenied,
      'You do not have permission to do this',
    );
  }
}
