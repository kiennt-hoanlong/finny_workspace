import { EJournalEntryKind } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  CASH_FLOW_GROUP_LINE_SELECT,
  copyOfGroup,
  ICashFlowLineGroup,
  toCashFlowGroups,
} from './cash-flow-line-group';
import { findMirrorGroup, ICashFlowSides, oppositeDirection } from './cash-flow-line.rules';

type TTx = Prisma.TransactionClient;

/** An entry as far as whose its cash lines are. */
interface ICashFlowOwner {
  id: string;
  kind: EJournalEntryKind;
  revisionCount: number;
  reversesEntryId: string | null;
}

interface IReversedPair {
  originalId: string;
  reversalId: string;
}

/** A group of a reversal made again as the one of the original it turns around. */
interface IFollowedGroup {
  before: ICashFlowLineGroup;
  original: ICashFlowLineGroup;
  /** Of its parts now, by number. */
  ids: string[];
}

/**
 * M-18 (QT-78 f, data-design 5.7): the cash lines of a reversal are those of its original turned
 * around, the same parts under the same indicators, so that both cancel out on B03. They change with
 * those of the original and never by themselves. Where an amendment makes the reversal move other
 * money, the lines of that money are its own.
 */
@Injectable()
export class CashFlowMirrorService {
  /**
   * The ids of the cash lines the reversals among these entries have of their own. One never amended
   * has none, so nothing is read for it.
   */
  async findOwnLines(db: TTx, entries: readonly ICashFlowOwner[]): Promise<ReadonlySet<string>> {
    const amended = new Map(
      entries.flatMap(({ id, kind, revisionCount, reversesEntryId }): [string, string][] =>
        kind === EJournalEntryKind.Reversal && revisionCount > 0 && reversesEntryId !== null
          ? [[id, reversesEntryId]]
          : [],
      ),
    );
    if (amended.size === 0) {
      return new Set();
    }
    const groups = await this.readGroups(db, [...amended].flat());
    const groupsOf = (entryId: string) =>
      groups.filter(({ journalEntryId }) => journalEntryId === entryId);
    const own = [...amended].flatMap(([reversalId, originalId]) => {
      const sides = { siblings: groupsOf(reversalId), others: groupsOf(originalId) };
      return sides.siblings.filter((group) => findMirrorGroup(group, sides) === null);
    });
    return new Set(own.flatMap(({ parts }) => parts.map(({ id }) => id)));
  }

  /**
   * The group of the reversal that turns one of the original around, made again as that one is now;
   * `null` when an amendment left none. Under the locks of both entries.
   */
  async follow(
    tx: TTx,
    { originalId, reversalId }: IReversedPair,
    { journalLineId, groupNo }: Pick<ICashFlowLineGroup, 'journalLineId' | 'groupNo'>,
  ): Promise<IFollowedGroup | null> {
    const sides = await this.readSides(tx, { originalId, reversalId });
    const original = sides.siblings.find(
      (group) => group.journalLineId === journalLineId && group.groupNo === groupNo,
    );
    if (original === undefined) {
      throw new Error(`The group just changed on ${journalLineId} was not read`);
    }
    return this.turnAround(tx, original, sides);
  }

  /**
   * An amendment of a reversal built its cash lines again by the mapping: what still turns a group
   * of the original around reports what that one does, whatever the mapping says by now.
   */
  async restore(tx: TTx, pair: IReversedPair): Promise<void> {
    const sides = await this.readSides(tx, pair);
    for (const original of sides.siblings) {
      await this.turnAround(tx, original, sides);
    }
  }

  private async readSides(
    tx: TTx,
    { originalId, reversalId }: IReversedPair,
  ): Promise<ICashFlowSides<ICashFlowLineGroup>> {
    const groups = await this.readGroups(tx, [originalId, reversalId]);
    return {
      siblings: groups.filter(({ journalEntryId }) => journalEntryId === originalId),
      others: groups.filter(({ journalEntryId }) => journalEntryId === reversalId),
    };
  }

  private async readGroups(db: TTx, entryIds: readonly string[]): Promise<ICashFlowLineGroup[]> {
    const lines = await db.cashFlowLine.findMany({
      where: { journalEntryId: { in: [...entryIds] } },
      orderBy: [{ journalLine: { lineNo: 'asc' } }, { groupNo: 'asc' }, { partNo: 'asc' }],
      select: CASH_FLOW_GROUP_LINE_SELECT,
    });
    return toCashFlowGroups(lines);
  }

  private async turnAround(
    tx: TTx,
    original: ICashFlowLineGroup,
    sides: ICashFlowSides<ICashFlowLineGroup>,
  ): Promise<IFollowedGroup | null> {
    const before = findMirrorGroup(original, sides);
    if (before === null) {
      return null;
    }
    const extra = before.parts.filter(
      ({ partNo }) => !original.parts.some((part) => part.partNo === partNo),
    );
    if (extra.length > 0) {
      await tx.cashFlowLine.deleteMany({ where: { id: { in: extra.map(({ id }) => id) } } });
    }
    const ids: string[] = [];
    for (const part of original.parts) {
      const data = {
        ...copyOfGroup(part),
        journalEntryId: before.journalEntryId,
        journalLineId: before.journalLineId,
        groupNo: before.groupNo,
        partNo: part.partNo,
        direction: oppositeDirection(part.direction),
        editedById: part.editedById,
        editedAt: part.editedAt,
        editReason: part.editReason,
      };
      const existing = before.parts.find(({ partNo }) => partNo === part.partNo);
      const { id } =
        existing === undefined
          ? await tx.cashFlowLine.create({ data, select: { id: true } })
          : await tx.cashFlowLine.update({
              where: { id: existing.id },
              data: { ...data, version: { increment: 1 } },
              select: { id: true },
            });
      ids.push(id);
    }
    return { before, original, ids };
  }
}
