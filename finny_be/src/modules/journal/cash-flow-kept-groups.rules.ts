import { ECashFlowIndicatorSource } from '@finny/shared';
import { ICashFlowLineGroup, reportedBy } from './cash-flow-line-group';
import { IClassifiedCashFlowPart } from './journal-cash-flow.rules';
import { uniqueIds } from './unique-ids';

/** A line of an entry: saved again, it keeps its id and nothing else for sure. */
export interface IEntryLine {
  id: string;
  lineNo: number;
  accountId: string;
}

/** A group of cash lines as it was before its entry was saved again, its lines numbered as now. */
interface IEarlierGroup extends Pick<
  ICashFlowLineGroup,
  | 'key'
  | 'lineNo'
  | 'contraAccountIds'
  | 'contraPartnerId'
  | 'isInternal'
  | 'direction'
  | 'amount'
  | 'origin'
  | 'parts'
> {
  /** The contra lines it stood for that are still in the entry, whatever they say now. */
  contraLineNos: readonly number[];
}

/**
 * The groups whose line is still there, on the same cash account, with the numbers the lines have
 * now.
 */
export const renumberGroups = (
  groups: readonly ICashFlowLineGroup[],
  linesBefore: readonly IEntryLine[],
  lines: readonly IEntryLine[],
): (ICashFlowLineGroup & IEarlierGroup)[] => {
  const lineById = new Map(lines.map((line) => [line.id, line]));
  return uniqueIds(groups.map(({ journalLineId }) => journalLineId)).flatMap((cashLineId) => {
    const cashLine = lineById.get(cashLineId);
    if (cashLine === undefined) {
      return [];
    }
    const ofLine = groups.filter(
      ({ journalLineId, cashAccountId }) =>
        journalLineId === cashLineId && cashAccountId === cashLine.accountId,
    );
    const contraLines = linesBefore.map(({ id, lineNo }) => ({
      group: ofLine.find(({ sources }) =>
        sources.some(({ contraLineNo }) => contraLineNo === lineNo),
      ),
      lineNo: lineById.get(id)?.lineNo,
    }));
    return ofLine.map((group) => ({
      ...group,
      lineNo: cashLine.lineNo,
      contraLineNos: contraLines.flatMap((line) =>
        line.group === group ? (line.lineNo ?? []) : [],
      ),
    }));
  });
};

/** Whether an accountant split the group into parts (QT-79 c). */
export const isSplitGroup = ({ parts }: Pick<ICashFlowLineGroup, 'parts'>): boolean =>
  parts.length > 1;

const isChosen = ({ parts }: IEarlierGroup): boolean =>
  parts.some(({ source }) => source === ECashFlowIndicatorSource.Accountant);

const hasItsAccounts = (group: IEarlierGroup, own: readonly IClassifiedCashFlowPart[]): boolean => {
  const accountIds = new Set(own.map(({ contraAccountId }) => contraAccountId));
  return group.contraAccountIds.every((id) => accountIds.has(id));
};

const movesItsMoney = (group: IEarlierGroup, own: readonly IClassifiedCashFlowPart[]): boolean =>
  own.reduce((total, { amount }) => total + amount, 0) === group.amount &&
  own.every(({ direction }) => direction === group.direction);

const hasOneMark = (own: readonly IClassifiedCashFlowPart[]): boolean =>
  own.every(({ isInternal }) => isInternal === own[0]?.isInternal);

type TPartsByGroup<TGroup> = ReadonlyMap<TGroup, readonly IClassifiedCashFlowPart[]>;

const toPartsByGroup = <TGroup>(
  traced: ReadonlyMap<IClassifiedCashFlowPart, TGroup>,
): TPartsByGroup<TGroup> => {
  const byGroup = new Map<TGroup, IClassifiedCashFlowPart[]>();
  traced.forEach((group, part) => {
    const own = byGroup.get(group);
    if (own === undefined) byGroup.set(group, [part]);
    else own.push(part);
  });
  return byGroup;
};

/** The groups by what they are: money between a cash line and an account. */
const composeAgainst = <TGroup extends IEarlierGroup>(earlier: readonly TGroup[]) => {
  const keyOf = (lineNo: number, accountId: string): string => `${lineNo} ${accountId}`;
  const byKey = new Map<string, TGroup[]>();
  earlier.forEach((group) => {
    group.contraAccountIds.forEach((accountId) => {
      const key = keyOf(group.lineNo, accountId);
      const others = byKey.get(key);
      if (others === undefined) byKey.set(key, [group]);
      else others.push(group);
    });
  });
  return ({ cashLineNo, contraAccountId }: IClassifiedCashFlowPart): readonly TGroup[] =>
    byKey.get(keyOf(cashLineNo, contraAccountId)) ?? [];
};

/**
 * Which group of before each part goes on with. An indicator is chosen for money of the entry, so a
 * contra line stays in the group it was in, whoever its partner is by now. A new line adds to the
 * cash line it falls in: the one group with its mark or, of several, the one with its partner. Where
 * there is none, it stands for a line taken away: one new line for each group, while there is one.
 */
const traceParts = <TGroup extends IEarlierGroup>(
  parts: readonly IClassifiedCashFlowPart[],
  earlier: readonly TGroup[],
  isReversal: boolean,
): Map<IClassifiedCashFlowPart, TGroup> => {
  type TFind = (part: IClassifiedCashFlowPart, own: TPartsByGroup<TGroup>) => TGroup | undefined;
  const against = composeAgainst(earlier);
  // A group of a reversal that takes back what its original moved is whole: new money is not of it.
  const findOpen = (part: IClassifiedCashFlowPart, own: TPartsByGroup<TGroup>): TGroup[] =>
    against(part).filter((group) => !isReversal || !movesItsMoney(group, own.get(group) ?? []));
  const findOwn: TFind = (part) =>
    against(part).find(({ contraLineNos }) => contraLineNos.includes(part.contraLineNo));
  const findJoined: TFind = (part, own) => {
    const alike = findOpen(part, own).filter(({ isInternal }) => isInternal === part.isInternal);
    const likely =
      alike.length > 1
        ? alike.filter(({ contraPartnerId }) => contraPartnerId === part.contraPartnerId)
        : alike;
    return likely.length === 1 ? likely[0] : undefined;
  };
  const findReplaced: TFind = (part, own) => {
    const isMissingFrom =
      (byGroup: TPartsByGroup<TGroup>) =>
      (group: TGroup): boolean =>
        !(byGroup.get(group) ?? []).some(
          ({ contraAccountId }) => contraAccountId === part.contraAccountId,
        );
    const left = findOpen(part, own).filter(isMissingFrom(own));
    return left.find(isMissingFrom(toPartsByGroup(traced))) ?? left[0];
  };
  const traced = new Map<IClassifiedCashFlowPart, TGroup>();
  [findOwn, findJoined, findReplaced].forEach((find) => {
    const own = toPartsByGroup(traced);
    parts.forEach((part) => {
      const group = traced.has(part) ? undefined : find(part, own);
      if (group !== undefined) traced.set(part, group);
    });
  });
  return traced;
};

/**
 * QT-78 g: an indicator an accountant chose for a whole group stays while the cash account and the
 * contra accounts do; a split, while the money does too, since its parts add up to it, and is still
 * one cash line. A reversal takes money back from where its original put it, whoever put it there
 * (QT-78 f): what it has of the original stays while the money does.
 */
const isKept = (
  group: IEarlierGroup,
  own: readonly IClassifiedCashFlowPart[],
  isReversal: boolean,
): boolean => {
  if (!hasItsAccounts(group, own)) {
    return false;
  }
  if (isSplitGroup(group)) {
    return movesItsMoney(group, own) && hasOneMark(own);
  }
  return isChosen(group) || (isReversal && group.origin !== '' && movesItsMoney(group, own));
};

/**
 * What makes one cash line of the money of several groups. One goes in two when its money comes to
 * have two marks, each with what was chosen for the whole (QT-78 b): with one mark again they are
 * one. In a reversal, only what comes from one group of its original, which it then turns around.
 */
const composeIdentity = (
  { key, lineNo, origin, parts }: IEarlierGroup,
  isReversal: boolean,
): string =>
  parts.length > 1
    ? key
    : JSON.stringify([lineNo, isReversal ? origin : null, parts.map(reportedBy)]);

/**
 * The parts of an entry saved again that stay in the group they were in, whatever the mapping makes
 * of them by now: it may have been changed since. The others are for the mapping to group. Of the
 * groups that are one by now, the first stands for all, rather one that had the mark they all have.
 */
export const findKeptGroups = <TGroup extends IEarlierGroup>(
  parts: readonly IClassifiedCashFlowPart[],
  earlier: readonly TGroup[],
  isReversal: boolean,
): Map<IClassifiedCashFlowPart, TGroup> => {
  const traced = traceParts(parts, earlier, isReversal);
  const ownParts = toPartsByGroup(traced);
  const kept = [...traced].flatMap(([part, group]) =>
    isKept(group, ownParts.get(group) ?? [], isReversal)
      ? [{ part, group, identity: `${part.isInternal} ${composeIdentity(group, isReversal)}` }]
      : [],
  );
  const firsts = new Map<string, TGroup>();
  const withItsMark = kept.filter(({ part, group }) => part.isInternal === group.isInternal);
  [...withItsMark, ...kept].forEach(({ identity, group }) => {
    if (!firsts.has(identity)) firsts.set(identity, group);
  });
  return new Map(kept.map(({ part, group, identity }) => [part, firsts.get(identity) ?? group]));
};
