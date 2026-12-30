import {
  composePermissionCode,
  EApprovalRequestKind,
  EApprovalRequestStatus,
  EApprovalTargetType,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PermissionsService } from '../access-control/permissions.service';
import { IAccountCashSource } from './account-cash-use.rules';

const FIN02_VIEW = composePermissionCode(EAuditModule.Fin02, EPermissionAction.View);

/** What the rules of UC 4.2 read of the cash sources pointing at an account (1c, 3b, 4d1). */
@Injectable()
export class AccountCashUseService {
  constructor(private readonly permissions: PermissionsService) {}

  /** By code, at any company or at one, with whether each waits to be used again. */
  async findSources(
    tx: Prisma.TransactionClient,
    accountId: string,
    companyId?: string,
  ): Promise<IAccountCashSource[]> {
    const sources = await tx.cashSource.findMany({
      where: { accountId, companyId },
      select: { id: true, code: true, name: true, companyId: true, status: true },
      orderBy: { code: 'asc' },
    });
    if (sources.length === 0) {
      return [];
    }
    const reactivating = await tx.approvalRequest.findMany({
      where: {
        kind: EApprovalRequestKind.CashSourceReactivate,
        targetType: EApprovalTargetType.CashSource,
        targetKey: { in: sources.map((source) => source.id) },
        status: EApprovalRequestStatus.Pending,
      },
      select: { targetKey: true },
    });
    const waiting = new Set(reactivating.map((request) => request.targetKey));
    return sources.map((source) => ({ ...source, hasPendingReactivation: waiting.has(source.id) }));
  }

  /** The companies the user views FIN-02 at: a refusal names nothing of the others. */
  async findVisibleCompanies(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<ReadonlySet<string>> {
    const seen = await this.permissions.findCompaniesWithCell(tx, [userId], FIN02_VIEW);
    return seen.get(userId) ?? new Set();
  }
}
