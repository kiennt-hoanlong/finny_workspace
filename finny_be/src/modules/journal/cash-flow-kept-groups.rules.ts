import { ECashFlowIndicatorSource } from '@finny/shared';
import { ICashFlowLineGroup } from './cash-flow-line-group';
import { IClassifiedCashFlowPart } from './journal-cash-flow.rules';
import { uniqueIds } from './unique-ids';

/** A line of an entry: saved again, it keeps its id and nothing else for sure. */
export interface IEntryLine {
  id: string;
  lineNo: number;
  accountId: string;
  partnerId: string | null;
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
  | 'parts'
> {
  /** The contra lines it stood for that are still in the entry, whatever they say now. */
  contraLineNos: readonly number[];
}

/**
 * Which group of a cash line one of its contra lines was in. The number of the line tells it, except
 * in a reversal: the groups there may have the numbers of its original, so the partner comes first.
 */
const findGroupOf = (
  { lineNo, accountId, partnerId }: IEntryLine,
  groups: readonly ICashFlowLineGroup[],
  isReversal: boolean,
): ICashFlowLineGroup | undefined => {
  const against = groups.filter(({ contraAccountIds }) => contraAccountIds.includes(accountId));
  const ofPartner = isReversal
    ? against.filter(({ contraPartnerId }) => contraPartnerId === partnerId)
    : [];
  const isNamed = ({ sourceLineNos }: ICashFlowLineGroup): boolean =>
    sourceLineNos.includes(lineNo);
  return ofPartner.find(isNamed) ?? ofPartner[0] ?? against.find(isNamed);
};

/**
 * The groups whose line is still there, on the same cash account, with the numbers the lines have
 * now.
 */
export const renumberGroups = (
  groups: readonly ICashFlowLineGroup[],
  linesBefore: readonly IEntryLine[],
  lines: readonly IEntryLine[],
  isReversal: boolean,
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
    const contraLines = linesBefore.map((line) => ({
      group: findGroupOf(line, ofLine, isReversal),
      lineNo: lineById.get(line.id)?.lineNo,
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
 * there is none, it stands for a line taken away.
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
  const findReplaced: TFind = (part, own) =>
    findOpen(part, own).find(
      (group) =>
        !(own.get(group) ?? []).some(
          ({ contraAccountId }) => contraAccountId === part.contraAccountId,
        ),
    );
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
 * one cash line. A reversal has every group from its original (QT-78 f): each is kept like a split.
 */
const isKept = (
  group: IEarlierGroup,
  own: readonly IClassifiedCashFlowPart[],
  isReversal: boolean,
): boolean => {
  if (!hasItsAccounts(group, own)) {
    return false;
  }
  if (isChosen(group) && !isSplitGroup(group)) {
    return true;
  }
  return (isChosen(group) || isReversal) && movesItsMoney(group, own) && hasOneMark(own);
};

/**
 * The parts of an entry saved again that stay in the group they were in, whatever the mapping makes
 * of them by now: it may have been changed since. The others are for the mapping to group.
 */
export const findKeptGroups = <TGroup extends IEarlierGroup>(
  parts: readonly IClassifiedCashFlowPart[],
  earlier: readonly TGroup[],
  isReversal: boolean,
): Map<IClassifiedCashFlowPart, TGroup> => {
  const traced = traceParts(parts, earlier, isReversal);
  const ownParts = toPartsByGroup(traced);
  return new Map(
    [...traced].filter(([, group]) => isKept(group, ownParts.get(group) ?? [], isReversal)),
  );
};
