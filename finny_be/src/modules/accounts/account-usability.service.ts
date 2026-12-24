import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { composeAccountUse, IAccountUse } from './account-usability.rules';
import { visibleAt } from './account.view';

const USABILITY_SELECT = {
  id: true,
  code: true,
  name: true,
  parentId: true,
  companyId: true,
  company: { select: { name: true } },
  status: true,
  postingLocked: true,
} as const satisfies Prisma.AccountSelect;

/** Whether another catalogue may point to an account, or an entry be posted to it (QT-04, QT-07). */
@Injectable()
export class AccountUsabilityService {
  /**
   * The accounts the company sees, by id, read through the transaction about to use one. The chart
   * is a few hundred rows: read whole, since a parent is known by its children.
   */
  async readAt(tx: Prisma.TransactionClient, companyId: string): Promise<Map<string, IAccountUse>> {
    const accounts = await tx.account.findMany({
      where: visibleAt(companyId),
      select: USABILITY_SELECT,
    });
    return composeAccountUse(accounts, companyId);
  }
}
