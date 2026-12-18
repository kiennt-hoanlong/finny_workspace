import { EAuditAction, ECatalogStatus } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isForeignKeyViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { composeAccountEntry } from './account-audit';
import {
  accountHasActiveChildrenError,
  accountInUseError,
  accountParentNotActiveError,
  accountStatusChangedError,
} from './account-errors';
import { AccountReadsService, workingCompanyOf } from './account-reads.service';
import { ACCOUNT_SELECT, IAccountViewRow, TAccountRow, visibleAt } from './account.view';

/**
 * "Ngừng dùng", "Dùng lại" and "Xóa" (FIN-02 UC 4.2), all for the Delete cell. A change of status
 * is one conditional `updateMany`: a second click, or someone first, finds nothing to change.
 * The rules on balances and journal entries (1a, 3a of entries) wait for FIN-13.
 */
@Injectable()
export class AccountStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reads: AccountReadsService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** 1b: no active child may be left under it. */
  async deactivate(id: string, user: IAuthUser, context: IAuditContext): Promise<IAccountViewRow> {
    await this.prisma.serializable(async (tx) => {
      const account = await this.findVisible(tx, id, user);
      const activeChildren = await tx.account.count({
        where: { parentId: id, status: ECatalogStatus.Active },
      });
      if (activeChildren > 0) {
        throw accountHasActiveChildrenError();
      }
      await this.moveStatus(tx, account, ECatalogStatus.Active, ECatalogStatus.Inactive, context);
    });
    return this.reads.findOne(user, id);
  }

  /** 2a: the parent has to be active first. */
  async reactivate(id: string, user: IAuthUser, context: IAuditContext): Promise<IAccountViewRow> {
    await this.prisma.serializable(async (tx) => {
      const account = await this.findVisible(tx, id, user);
      const parent = account.parentId
        ? await tx.account.findUnique({
            where: { id: account.parentId },
            select: { code: true, status: true },
          })
        : null;
      if (parent?.status === ECatalogStatus.Inactive) {
        throw accountParentNotActiveError(parent.code);
      }
      await this.moveStatus(tx, account, ECatalogStatus.Inactive, ECatalogStatus.Active, context);
    });
    return this.reads.findOne(user, id);
  }

  /**
   * 3: a child account, or a row of another catalogue pointing to it (the foreign keys), means it
   * is used (3a, QT-02). The parent is postable again once it has no child (QT-07).
   */
  async remove(id: string, user: IAuthUser, context: IAuditContext): Promise<void> {
    try {
      await this.prisma.serializable(async (tx) => {
        const account = await this.findVisible(tx, id, user);
        if ((await tx.account.count({ where: { parentId: id } })) > 0) {
          throw accountInUseError();
        }
        await tx.account.delete({ where: { id } });
        await this.auditLog.record(
          tx,
          context,
          composeAccountEntry(EAuditAction.Delete, account, account, null),
        );
      });
    } catch (error) {
      if (isForeignKeyViolation(error, '_fkey')) {
        throw accountInUseError();
      }
      throw error;
    }
  }

  private async findVisible(
    tx: Prisma.TransactionClient,
    id: string,
    user: IAuthUser,
  ): Promise<TAccountRow> {
    const account = await tx.account.findFirst({
      where: { id, ...visibleAt(workingCompanyOf(user)) },
      select: ACCOUNT_SELECT,
    });
    if (!account) {
      throw new NotFoundException('Account not found');
    }
    return account;
  }

  /** R20, R21: an account not in `from` is refused, and nothing is logged. */
  private async moveStatus(
    tx: Prisma.TransactionClient,
    account: TAccountRow,
    from: ECatalogStatus,
    to: ECatalogStatus,
    context: IAuditContext,
  ): Promise<void> {
    const { count } = await tx.account.updateMany({
      where: { id: account.id, status: from },
      data: { status: to },
    });
    if (count === 0) {
      throw accountStatusChangedError();
    }
    await this.auditLog.record(
      tx,
      context,
      composeAccountEntry(EAuditAction.Update, account, { status: from }, { status: to }),
    );
  }
}
