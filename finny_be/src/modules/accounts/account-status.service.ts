import {
  composePermissionCode,
  EApprovalRequestKind,
  EApprovalRequestStatus,
  EApprovalTargetType,
  EAuditAction,
  EAuditModule,
  ECatalogStatus,
  EPermissionAction,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isForeignKeyViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { DefaultAccountReadsService } from '../default-accounts/default-account-reads.service';
import { SampleEntryReadsService } from '../sample-entries/sample-entry-reads.service';
import { composeAccountEntry } from './account-audit';
import { findCashSourceUse, IAccountCashUse } from './account-cash-use.rules';
import { findDefaultAccountUse, findSampleEntryUse } from './account-catalog-use.rules';
import {
  accountHasActiveChildrenError,
  accountInUseError,
  accountParentNotActiveError,
  accountStatusChangedError,
} from './account-errors';
import { findExpenseItemUse } from './account-expense-use.rules';
import { ACCOUNT_OTHER_USES, isAccountUsedElsewhere } from './account-other-use.rules';
import { AccountReadsService, workingCompanyOf } from './account-reads.service';
import { ACCOUNT_SELECT, IAccountViewRow, TAccountRow, visibleAt } from './account.view';

const throwUse = (use: IAccountCashUse | null, message: string): void => {
  if (use) {
    throw new AppException(HttpStatus.CONFLICT, use.code, message, { mentions: use.mentions });
  }
};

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
    private readonly permissions: PermissionsService,
    private readonly sampleEntries: SampleEntryReadsService,
    private readonly defaultAccounts: DefaultAccountReadsService,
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
      await this.assertNoCashSourceUse(tx, account, user, true);
      await this.assertNoExpenseItemUse(tx, account);
      await this.assertNoCatalogUse(tx, account, user);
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
        await this.assertNoCashSourceUse(tx, account, user, false);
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

  /** UC 4.2 nhánh 1c, issue #19: the cash sources pointing at the account, at any company. */
  private async assertNoCashSourceUse(
    tx: Prisma.TransactionClient,
    account: TAccountRow,
    user: IAuthUser,
    isDeactivation: boolean,
  ): Promise<void> {
    const sources = await tx.cashSource.findMany({
      where: { accountId: account.id },
      select: { id: true, code: true, companyId: true, status: true },
      orderBy: { code: 'asc' },
    });
    if (sources.length === 0) {
      return;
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
    const seen = await this.permissions.findCompaniesWithCell(
      tx,
      [user.id],
      composePermissionCode(EAuditModule.Fin02, EPermissionAction.View),
    );
    const use = findCashSourceUse(
      account.code,
      sources.map((source) => ({ ...source, hasPendingReactivation: waiting.has(source.id) })),
      seen.get(user.id) ?? new Set(),
      isDeactivation,
    );
    // 3b is asked after 3a: used anywhere else, the account is not freed by the CEO's decision.
    if (use && !isDeactivation && (await this.isUsedElsewhere(tx, account.id))) {
      throw accountInUseError();
    }
    throwUse(use, 'A cash source uses the account');
  }

  private async isUsedElsewhere(tx: Prisma.TransactionClient, id: string): Promise<boolean> {
    const { _count } = await tx.account.findUniqueOrThrow({
      where: { id },
      select: { _count: { select: ACCOUNT_OTHER_USES } },
    });
    return isAccountUsedElsewhere(_count);
  }

  /** UC 4.2 nhánh 1c: the expense items suggesting the account. */
  private async assertNoExpenseItemUse(
    tx: Prisma.TransactionClient,
    account: TAccountRow,
  ): Promise<void> {
    const items = await tx.expenseItem.findMany({
      where: { suggestedAccountId: account.id },
      select: { code: true, status: true },
      orderBy: { code: 'asc' },
    });
    const use = findExpenseItemUse(account.code, items);
    if (use) {
      throw new AppException(HttpStatus.CONFLICT, use.code, 'An expense item uses the account', {
        mentions: use.mentions,
      });
    }
  }

  /** UC 4.2 nhánh 1c: the sample entries and default account rows using the account. */
  private async assertNoCatalogUse(
    tx: Prisma.TransactionClient,
    account: TAccountRow,
    user: IAuthUser,
  ): Promise<void> {
    const entries = await this.sampleEntries.findUsingAccount(tx, account.id);
    throwUse(findSampleEntryUse(account.code, entries), 'A sample entry uses the account');
    const rows = await this.defaultAccounts.findUsingAccount(tx, account.id);
    const seen = await this.permissions.findCompaniesWithCell(
      tx,
      [user.id],
      composePermissionCode(EAuditModule.Fin02, EPermissionAction.View),
    );
    throwUse(
      findDefaultAccountUse(account.code, rows, seen.get(user.id) ?? new Set()),
      'A default account uses the account',
    );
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
