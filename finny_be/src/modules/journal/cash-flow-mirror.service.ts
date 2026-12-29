import { EJournalEntryKind } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  CASH_FLOW_GROUP_LINE_SELECT,
  copyOfGroup,
  ICashFlowLineGroup,
  toCashFlowGroups,
} from './cash-flow-line-group';
import { oppositeDirection } from './cash-flow-line.rules';
import { pairMirrorGroups, TKnownMirrors } from './cash-flow-mirror.rules';

type TTx = Prisma.TransactionClient;

/** An entry as far as whose its cash lines are. */
interface ICashFlowOwner {
  id: string;
  kind: EJournalEntryKind;
  revisionCount: number;
  reversesEntryId: string | null;
}

/** A reversed entry with its reversal. */
interface IReversedPair {
  originalId: string;
  reversalId: string;
}

/** The groups of both, each in the order of the lines. */
interface IMirrorSides {
  original: ICashFlowLineGroup[];
  reversal: ICashFlowLineGroup[];
}

/** By the key of a group of an original: the group of its reversal that turns it around. */
export type TCashFlowMirrors = ReadonlyMap<string, ICashFlowLineGroup>;

/** A group of the original with the ids of the parts of the reversal made again as it is. */
interface IFollowedGroup {
  original: ICashFlowLineGroup;
  /** By number. */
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
    const amended = entries.flatMap(({ id, kind, revisionCount, reversesEntryId }) =>
      kind === EJournalEntryKind.Reversal && revisionCount > 0 && reversesEntryId !== null
        ? [{ originalId: reversesEntryId, reversalId: id }]
        : [],
    );
    const sides = await this.readSides(db, amended);
    const own = sides.flatMap(({ original, reversal }) => {
      const pairs = pairMirrorGroups(reversal, original);
      return reversal.filter((group) => !pairs.has(group));
    });
    return new Set(own.flatMap(({ parts }) => parts.map(({ id }) => id)));
  }

  /**
   * Which group of each reversal turns which one of its original around. Read under the locks of both
   * and before anything changes, while the two of them report the same: that tells apart the ones
   * that move the same money.
   */
  async findMirrors(tx: TTx, entries: readonly IReversedPair[]): Promise<TCashFlowMirrors> {
    const sides = await this.readSides(tx, entries);
    return new Map(
      sides.flatMap(({ original, reversal }) =>
        [...pairMirrorGroups(reversal, original)].map(
          ([group, turned]): [string, ICashFlowLineGroup] => [turned.key, group],
        ),
      ),
    );
  }

  /** The group of the reversal made again as the one of the original it turns around is now. */
  async follow(
    tx: TTx,
    mirror: ICashFlowLineGroup,
    { journalLineId, groupNo }: Pick<ICashFlowLineGroup, 'journalLineId' | 'groupNo'>,
  ): Promise<IFollowedGroup> {
    const [original] = await this.readGroups(tx, { journalLineId, groupNo });
    if (original === undefined) {
      throw new Error(`The group just changed on ${journalLineId} was not read`);
    }
    return { original, ids: await this.turnAround(tx, mirror, original) };
  }

  /**
   * An amendment of a reversal built its cash lines again by the mapping: what still turns a group
   * of the original around reports what that one does, whatever the mapping says by now. `known`:
   * which went with which before it.
   */
  async restore(tx: TTx, entries: IReversedPair, known: TKnownMirrors): Promise<void> {
    for (const { original, reversal } of await this.readSides(tx, [entries])) {
      for (const [group, turned] of pairMirrorGroups(reversal, original, known)) {
        await this.turnAround(tx, group, turned);
      }
    }
  }

  private async readSides(db: TTx, entries: readonly IReversedPair[]): Promise<IMirrorSides[]> {
    if (entries.length === 0) {
      return [];
    }
    const groups = await this.readGroups(db, {
      journalEntryId: {
        in: entries.flatMap(({ originalId, reversalId }) => [originalId, reversalId]),
      },
    });
    const groupsOf = (entryId: string) =>
      groups.filter(({ journalEntryId }) => journalEntryId === entryId);
    return entries.map(({ originalId, reversalId }) => ({
      original: groupsOf(originalId),
      reversal: groupsOf(reversalId),
    }));
  }

  private async readGroups(
    db: TTx,
    where: Prisma.CashFlowLineWhereInput,
  ): Promise<ICashFlowLineGroup[]> {
    const lines = await db.cashFlowLine.findMany({
      where,
      orderBy: [{ journalLine: { lineNo: 'asc' } }, { groupNo: 'asc' }, { partNo: 'asc' }],
      select: CASH_FLOW_GROUP_LINE_SELECT,
    });
    return toCashFlowGroups(lines);
  }

  /** Answers the ids of the parts of `before` now, by number. */
  private async turnAround(
    tx: TTx,
    before: ICashFlowLineGroup,
    original: ICashFlowLineGroup,
  ): Promise<string[]> {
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
    return ids;
  }
}
