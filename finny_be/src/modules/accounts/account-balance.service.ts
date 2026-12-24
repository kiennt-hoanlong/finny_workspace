import {
  composePermissionCode,
  EAuditModule,
  EPermissionAction,
  IAccountBalanceRefusal,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TReadBooks } from '../../database/row-lock';
import { PermissionsService } from '../access-control/permissions.service';
import { CatalogueUsageService } from '../journal/catalogue-usage.service';
import { findAccountLeft, IAccountLeft } from './account-balance.rules';
import { AccountCashUseService } from './account-cash-use.service';
import { accountHasBalanceError } from './account-errors';
import { TAccountRow } from './account.view';

type TClient = Prisma.TransactionClient;

const FIN13_VIEW = composePermissionCode(EAuditModule.Fin13, EPermissionAction.View);

/** UC 4.2 nhánh 1a (QT-10): whether the books leave something on an account, and what to say of it. */
@Injectable()
export class AccountBalanceService {
  constructor(
    private readonly usage: CatalogueUsageService,
    private readonly permissions: PermissionsService,
    private readonly cashUse: AccountCashUseService,
  ) {}

  /** The caller holds the account (`lockRow`), so what is read stays true until it is done. */
  async assertSettled(
    tx: TClient,
    readBooks: TReadBooks,
    account: TAccountRow,
    { userId, companyId }: { userId: string; companyId: string },
  ): Promise<void> {
    const remainders = await readBooks((books) =>
      this.usage.findAccountRemainders(books, account.id),
    );
    if (remainders.length === 0) {
      return;
    }
    const companies = await tx.company.findMany({
      select: { id: true, name: true },
      orderBy: { code: 'asc' },
    });
    const visible = await this.cashUse.findVisibleCompanies(tx, userId);
    const left = findAccountLeft(
      remainders,
      companyId,
      companies.map(({ id }) => id),
      visible,
    );
    if (!left) {
      return;
    }
    const name = companies.find(({ id }) => id === left.companyId)?.name ?? null;
    const isNamed = left.companyId === companyId || visible.has(left.companyId);
    throw accountHasBalanceError({
      code: left.code,
      accountId: account.id,
      accountCode: account.code,
      companyName: isNamed ? name : null,
      left:
        left.companyId === companyId && (await this.seesBooks(tx, userId, companyId))
          ? await this.describe(tx, left)
          : null,
    });
  }

  private async seesBooks(tx: TClient, userId: string, companyId: string): Promise<boolean> {
    const seen = await this.permissions.findCompaniesWithCell(tx, [userId], FIN13_VIEW);
    return seen.get(userId)?.has(companyId) ?? false;
  }

  private async describe(tx: TClient, left: IAccountLeft): Promise<IAccountBalanceRefusal['left']> {
    const { amount, partnerId, employeeId, currencyCode } = left;
    const partner =
      partnerId &&
      (await tx.partner.findUnique({ where: { id: partnerId }, select: { name: true } }));
    const employee =
      employeeId &&
      (await tx.employee.findUnique({ where: { id: employeeId }, select: { fullName: true } }));
    const currency =
      currencyCode &&
      (await tx.currency.findUnique({
        where: { code: currencyCode },
        select: { code: true, decimals: true },
      }));
    return {
      amount,
      partyName: (partner && partner.name) || (employee && employee.fullName) || null,
      currency: currency || null,
    };
  }
}
