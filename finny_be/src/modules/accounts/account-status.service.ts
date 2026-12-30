import { EAuditAction, ECatalogStatus } from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isForeignKeyViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { lockRow, writeBehindRowLock } from '../../database/row-lock';
import { AuditLogService } from '../audit-log/audit-log.service';
import { DefaultAccountReadsService } from '../default-accounts/default-account-reads.service';
import { SampleEntryReadsService } from '../sample-entries/sample-entry-reads.service';
import { composeAccountEntry } from './account-audit';
import { AccountBalanceService } from './account-balance.service';
import { findPendingCashUse, IAccountCashUse } from './account-cash-use.rules';
import { AccountCashUseService } from './account-cash-use.service';
import { findCatalogueUses, findDefaultAccountUse } from './account-catalog-use.rules';
import {
  accountHasActiveChildrenError,
  accountInUseError,
  accountParentNotActiveError,
  accountStatusChangedError,
  accountUsedByCataloguesError,
} from './account-errors';
import { ACCOUNT_OTHER_USES, isAccountUsedElsewhere } from './account-other-use.rules';
import { AccountReadsService, workingCompanyOf } from './account-reads.service';
import { AccountVersionsService } from './account-versions.service';
import { IAccountViewRow, TAccountRow } from './account.view';

const WAITING_SOURCE = 'A cash source waiting for the CEO uses the account';

const throwUse = (use: IAccountCashUse | null, message: string): void => {
  if (use) {
    throw new AppException(HttpStatus.CONFLICT, use.code, message, { mentions: use.mentions });
  }
};

/**
 * "Ngừng dùng", "Dùng lại" and "Xóa" (FIN-02 UC 4.2), all for the Delete cell. A change of status
 * is one conditional `updateMany`: a second click, or someone first, finds nothing to change.
 */
@Injectable()
export class AccountStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reads: AccountReadsService,
    private readonly auditLog: AuditLogService,
    private readonly cashUse: AccountCashUseService,
    private readonly balance: AccountBalanceService,
    private readonly sampleEntries: SampleEntryReadsService,
    private readonly defaultAccounts: DefaultAccountReadsService,
    private readonly versions: AccountVersionsService,
  ) {}

  /**
   * 1a, 1b, 1c in this order (the diagram of UC 4.2). The account is held while the books are asked:
   * a posting under way is waited for, one that comes later finds the account out of use.
   */
  async deactivate(id: string, user: IAuthUser, context: IAuditContext): Promise<IAccountViewRow> {
    const caller = { userId: user.id, companyId: workingCompanyOf(user) };
    await writeBehindRowLock(this.prisma, async (tx, readBooks) => {
      const account = await this.versions.findRow(tx, id, caller.companyId, context);
      await lockRow(tx, 'accounts', id);
      await this.balance.assertSettled(tx, readBooks, account, caller);
      const activeChildren = await tx.account.count({
        where: { parentId: id, status: ECatalogStatus.Active },
      });
      if (activeChildren > 0) {
        throw accountHasActiveChildrenError();
      }
      await this.assertNoCatalogueUse(tx, account, user);
      await this.moveStatus(tx, account, ECatalogStatus.Active, ECatalogStatus.Inactive, context);
    });
    return this.reads.findOne(user, id);
  }

  /** 2a: the parent has to be active first. */
  async reactivate(id: string, user: IAuthUser, context: IAuditContext): Promise<IAccountViewRow> {
    await this.prisma.serializable(async (tx) => {
      const account = await this.versions.findRow(tx, id, workingCompanyOf(user), context);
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
        const account = await this.versions.findRow(tx, id, workingCompanyOf(user), context);
        if ((await tx.account.count({ where: { parentId: id } })) > 0) {
          throw accountInUseError();
        }
        await this.assertNoPendingCashSource(tx, account, user);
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

  /**
   * 1c: every entry in use of the expense items, sample entries and cash sources together, then the
   * default accounts, then the cash sources that only wait for the CEO.
   */
  private async assertNoCatalogueUse(
    tx: Prisma.TransactionClient,
    account: TAccountRow,
    user: IAuthUser,
  ): Promise<void> {
    const expenseItems = await tx.expenseItem.findMany({
      where: { suggestedAccountId: account.id },
      select: { code: true, name: true, status: true },
      orderBy: { code: 'asc' },
    });
    const sampleEntries = await this.sampleEntries.findUsingAccount(tx, account.id);
    const cashSources = await this.cashUse.findSources(tx, account.id);
    const seen = await this.cashUse.findVisibleCompanies(tx, user.id);
    const uses = findCatalogueUses({ expenseItems, sampleEntries, cashSources }, seen);
    if (uses.length > 0) {
      throw accountUsedByCataloguesError(account.code, uses);
    }
    const rows = await this.defaultAccounts.findUsingAccount(tx, account.id);
    throwUse(findDefaultAccountUse(account.code, rows, seen), 'A default account uses the account');
    throwUse(findPendingCashUse(account.code, cashSources, seen, true), WAITING_SOURCE);
  }

  /** 3b, asked after 3a: used anywhere else, the account is not freed by the CEO's decision. */
  private async assertNoPendingCashSource(
    tx: Prisma.TransactionClient,
    account: TAccountRow,
    user: IAuthUser,
  ): Promise<void> {
    const sources = await this.cashUse.findSources(tx, account.id);
    if (sources.length === 0) {
      return;
    }
    const seen = await this.cashUse.findVisibleCompanies(tx, user.id);
    const use = findPendingCashUse(account.code, sources, seen, false);
    if (use && (await this.isUsedElsewhere(tx, account.id))) {
      throw accountInUseError();
    }
    throwUse(use, WAITING_SOURCE);
  }

  private async isUsedElsewhere(tx: Prisma.TransactionClient, id: string): Promise<boolean> {
    const { _count } = await tx.account.findUniqueOrThrow({
      where: { id },
      select: { _count: { select: ACCOUNT_OTHER_USES } },
    });
    return isAccountUsedElsewhere(_count);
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
