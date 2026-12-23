import {
  ECashFlowClassification,
  getReportLineTitle,
  ICashFlowTarget,
  ICodedRef,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { visibleAt } from '../accounts/account.view';
import { fromDirectionColumn } from './cash-flow-direction';
import {
  classifyCashFlowPart,
  ICashFlowClass,
  ICashFlowMappingRow,
  ICashFlowMappingTable,
  ICashFlowMove,
} from './cash-flow-mapping.rules';

type TClient = Prisma.TransactionClient;

/** The money a sample transaction moves; `id` is `null` while it is not saved. */
export interface ISampleMoves {
  id: string | null;
  moves: readonly ICashFlowMove[];
}

/** "Không tính", then "Chưa phân loại", after the lines of B03 by code. */
const CLASS_ORDER: Readonly<Record<ECashFlowClassification, number>> = {
  [ECashFlowClassification.Classified]: 0,
  [ECashFlowClassification.Excluded]: 1,
  [ECashFlowClassification.Unclassified]: 2,
};

const compareTargets = (left: ICashFlowTarget, right: ICashFlowTarget): number =>
  CLASS_ORDER[left.classification] - CLASS_ORDER[right.classification] ||
  (left.indicator?.code ?? '').localeCompare(right.indicator?.code ?? '');

/**
 * The one reading of the mapping of cash lines to B03 (FIN-02 QT-90 d): FIN-13 classifies a cash
 * line by it as an entry is saved, "Thử tra" and the field of a sample transaction show what it
 * would give.
 */
@Injectable()
export class CashFlowMappingLookupService {
  /**
   * The rows that may apply to these contra accounts, those made for an account above one of them
   * included, with the chain of each account up the chart of the company; `companyId` is `null` when
   * only shared accounts are asked for. Shared by the group: the rows have no company.
   */
  async readTable(
    tx: TClient,
    companyId: string | null,
    contraAccountIds: readonly string[],
  ): Promise<ICashFlowMappingTable> {
    if (contraAccountIds.length === 0) {
      return { rows: [], chains: new Map() };
    }
    const chart = await tx.account.findMany({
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
    const chains = new Map(contraAccountIds.map((id) => [id, chainOf(id)]));
    const rows = await tx.cashFlowMapping.findMany({
      where: { contraAccountId: { in: [...new Set([...chains.values()].flat())] } },
      select: {
        id: true,
        direction: true,
        contraAccountId: true,
        sampleEntryId: true,
        reportLineId: true,
        isExcluded: true,
        contraAccount: { select: { code: true, name: true } },
      },
    });
    return {
      chains,
      rows: rows.map((row): ICashFlowMappingRow => ({
        id: row.id,
        direction: fromDirectionColumn(row.direction),
        contraAccountId: row.contraAccountId,
        sampleEntryId: row.sampleEntryId,
        reportLineId: row.reportLineId,
        isExcluded: row.isExcluded,
        // Names the mapping row by its contra account, the reason the screen gives for the
        // indicator ("dòng nối 331 khớp", chốt 6b A4); the indicator itself is shown apart.
        label: `${row.contraAccount.code} – ${row.contraAccount.name}`,
      })),
    };
  }

  /** The lines of B03 by id, named as beside their code. */
  async readIndicators(tx: TClient, ids: readonly string[]): Promise<Map<string, ICodedRef>> {
    if (ids.length === 0) return new Map();
    const rows = await tx.reportLine.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, code: true, name: true },
    });
    return new Map(rows.map((row) => [row.id, { ...row, name: getReportLineTitle(row.name) }]));
  }

  /**
   * Bảng 4.11a dòng 7: where the cash lines of each sample transaction go, each target once, the
   * lines of B03 by code (issue #71). In the order of `entries`; empty without a cash line.
   */
  async readSampleTargets(
    tx: TClient,
    entries: readonly ISampleMoves[],
  ): Promise<ICashFlowTarget[][]> {
    const accountIds = entries.flatMap(({ moves }) =>
      moves.map(({ contraAccountId }) => contraAccountId),
    );
    const table = await this.readTable(tx, null, [...new Set(accountIds)]);
    const classes = entries.map(({ id, moves }) =>
      moves.map((move) => classifyCashFlowPart(move, table, id)),
    );
    const indicators = await this.readIndicators(tx, indicatorIdsOf(classes.flat()));
    return classes.map((found) => composeTargets(found, indicators));
  }
}

const indicatorIdsOf = (classes: readonly ICashFlowClass[]): string[] => [
  ...new Set(classes.flatMap(({ indicatorId }) => (indicatorId === null ? [] : [indicatorId]))),
];

const composeTargets = (
  classes: readonly ICashFlowClass[],
  indicators: ReadonlyMap<string, ICodedRef>,
): ICashFlowTarget[] => {
  const targets = new Map<string, ICashFlowTarget>();
  classes.forEach(({ classification, indicatorId }) => {
    targets.set(`${classification} ${indicatorId ?? ''}`, {
      classification,
      indicator: indicatorId === null ? null : (indicators.get(indicatorId) ?? null),
    });
  });
  return [...targets.values()].sort(compareTargets);
};
