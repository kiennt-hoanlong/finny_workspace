import { ECatalogStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** What another catalogue checks of an account it points to (QT-04, QT-02 b). */
export interface IAccountLinkFact {
  id: string;
  code: string;
  /** `null`: shared by the group. */
  companyId: string | null;
  isActive: boolean;
}

/**
 * The one way other modules read accounts they point to. It takes the caller's client so the read
 * stays in the caller's serializable transaction.
 */
@Injectable()
export class AccountLinksService {
  async findLinkFacts(
    client: Prisma.TransactionClient,
    ids: readonly string[],
  ): Promise<IAccountLinkFact[]> {
    const rows = await client.account.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, code: true, companyId: true, status: true },
    });
    return rows.map(({ status, ...row }) => ({
      ...row,
      isActive: status === ECatalogStatus.Active,
    }));
  }
}
