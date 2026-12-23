import { ECatalogStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** What a catalogue shared by the group checks of an account at any level (QT-04, QT-02 b). */
export interface IAccountChainFact {
  id: string;
  code: string;
  /** The company whose own account it is, as messages name it; `null`: shared by the group. */
  companyName: string | null;
  isActive: boolean;
  /** Its number, then the number of each account above it. */
  chain: string[];
}

const LINK_SELECT = {
  id: true,
  code: true,
  parentId: true,
  status: true,
  company: { select: { name: true } },
} satisfies Prisma.AccountSelect;

type TLink = Prisma.AccountGetPayload<{ select: typeof LINK_SELECT }>;

/**
 * Accounts with those above them, for the rules that a child takes from its parent. It takes the
 * caller's client so the read stays in the caller's serializable transaction.
 */
@Injectable()
export class AccountChainsService {
  async findChainFacts(
    client: Prisma.TransactionClient,
    ids: readonly string[],
  ): Promise<Map<string, IAccountChainFact>> {
    const links = new Map<string, TLink>();
    let wanted = [...new Set(ids)];
    // One read a level: the chart is a few levels deep.
    while (wanted.length > 0) {
      const rows = await client.account.findMany({
        where: { id: { in: wanted } },
        select: LINK_SELECT,
      });
      rows.forEach((row) => links.set(row.id, row));
      wanted = rows.flatMap(({ parentId }) => (parentId && !links.has(parentId) ? [parentId] : []));
    }
    const chainOf = (row: TLink | undefined): string[] =>
      row ? [row.code, ...chainOf(row.parentId ? links.get(row.parentId) : undefined)] : [];
    return new Map(
      ids.flatMap((id) => {
        const row = links.get(id);
        if (!row) return [];
        const fact = {
          id,
          code: row.code,
          companyName: row.company?.name ?? null,
          isActive: row.status === ECatalogStatus.Active,
          chain: chainOf(row),
        };
        return [[id, fact] as const];
      }),
    );
  }
}
