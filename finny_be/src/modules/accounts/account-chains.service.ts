import { ECatalogStatus, TReportAccount } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { visibleAt } from './account.view';

/** What a catalogue shared by the group checks of an account at any level (QT-04, QT-02 b). */
export interface IAccountChainFact extends TReportAccount {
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
  balanceNature: true,
  termSplit: true,
  balanceBySubAccount: true,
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
          balanceNature: row.balanceNature,
          termSplit: row.termSplit,
          balanceBySubAccount: row.balanceBySubAccount,
          chain: chainOf(row),
        };
        return [[id, fact] as const];
      }),
    );
  }

  /** Whether the company sees the account: a shared one, or its own (QT-01). */
  async isVisible(
    client: Prisma.TransactionClient,
    companyId: string,
    id: string,
  ): Promise<boolean> {
    return (await client.account.count({ where: { id, ...visibleAt(companyId) } })) > 0;
  }

  /**
   * The id of each account, then those above it up the chart the company sees; `companyId` is `null`
   * for the shared chart. An account not on the chart has itself alone.
   */
  async findIdChains(
    client: Prisma.TransactionClient,
    companyId: string | null,
    ids: readonly string[],
  ): Promise<Map<string, string[]>> {
    const chart = await client.account.findMany({
      where: companyId === null ? { companyId: null } : visibleAt(companyId),
      select: { id: true, parentId: true },
    });
    const parentOf = new Map(chart.map(({ id, parentId }) => [id, parentId]));
    const chainOf = (accountId: string): string[] => {
      const chain: string[] = [];
      let current: string | null | undefined = accountId;
      while (current && !chain.includes(current)) {
        chain.push(current);
        current = parentOf.get(current);
      }
      return chain;
    };
    return new Map(ids.map((id) => [id, chainOf(id)]));
  }
}
