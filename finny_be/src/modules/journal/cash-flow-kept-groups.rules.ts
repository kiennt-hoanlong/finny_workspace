import { ECashFlowIndicatorSource } from '@finny/shared';
import { ICashFlowLineGroup } from './cash-flow-line-group';
import { ICashFlowPart } from './journal-cash-flow.rules';

/**
 * A group of cash lines as it was before its entry was saved again, `lineNo` being the number its
 * line has now.
 */
type TEarlierGroup = Pick<
  ICashFlowLineGroup,
  'key' | 'lineNo' | 'contraAccountIds' | 'contraPartnerId' | 'direction' | 'amount' | 'parts'
>;

/** Whether an accountant split the group into parts (QT-79 c). */
export const isSplitGroup = ({ parts }: Pick<ICashFlowLineGroup, 'parts'>): boolean =>
  parts.length > 1;

const accountKeyOf = ({ key }: TEarlierGroup, { contraAccountId }: ICashFlowPart): string =>
  `${key} ${contraAccountId}`;

/**
 * Which group of before each part goes on with: the one of its cash line against the same account
 * and partner. The partner of a contra line may have changed: such a part goes on with a group
 * nothing else stands for on that account.
 */
const traceParts = <TPart extends ICashFlowPart, TGroup extends TEarlierGroup>(
  parts: readonly TPart[],
  earlier: readonly TGroup[],
): Map<TPart, TGroup> => {
  const traced = new Map<TPart, TGroup>();
  const trace = (isLikely: (part: TPart, group: TGroup) => boolean): void => {
    parts.forEach((part) => {
      if (traced.has(part)) return;
      const found = earlier.find(
        (group) =>
          group.lineNo === part.cashLineNo &&
          group.contraAccountIds.includes(part.contraAccountId) &&
          isLikely(part, group),
      );
      if (found !== undefined) traced.set(part, found);
    });
  };
  trace((part, group) => part.contraPartnerId === group.contraPartnerId);
  const taken = new Set([...traced].map(([part, group]) => accountKeyOf(group, part)));
  trace((part, group) => !taken.has(accountKeyOf(group, part)));
  return traced;
};

const hasItsAccounts = (group: TEarlierGroup, own: readonly ICashFlowPart[]): boolean => {
  const accountIds = new Set(own.map(({ contraAccountId }) => contraAccountId));
  return group.contraAccountIds.every((id) => accountIds.has(id));
};

const movesItsMoney = (group: TEarlierGroup, own: readonly ICashFlowPart[]): boolean =>
  own.reduce((total, { amount }) => total + amount, 0) === group.amount &&
  own.every(
    ({ direction, contraPartnerId }) =>
      direction === group.direction && contraPartnerId === own[0]?.contraPartnerId,
  );

/**
 * QT-78 g: an indicator chosen by an accountant stays while the cash account and the contra accounts
 * do; a split, while the money does too, since its parts add up to it. A reversal has every group
 * from its original (QT-78 f): each is kept like a split.
 */
const isKept = (
  group: TEarlierGroup,
  own: readonly ICashFlowPart[],
  isReversal: boolean,
): boolean => {
  if (!hasItsAccounts(group, own)) {
    return false;
  }
  const isChosen = group.parts.some(({ source }) => source === ECashFlowIndicatorSource.Accountant);
  if (isChosen && !isSplitGroup(group)) {
    return true;
  }
  return (isChosen || isReversal) && movesItsMoney(group, own);
};

/**
 * The parts of an entry saved again that stay in the group they were in, whatever the mapping makes
 * of them by now: it may have been changed since. The others are for the mapping to group.
 */
export const findKeptGroups = <TPart extends ICashFlowPart, TGroup extends TEarlierGroup>(
  parts: readonly TPart[],
  earlier: readonly TGroup[],
  isReversal: boolean,
): Map<TPart, TGroup> => {
  const traced = traceParts(parts, earlier);
  const ownParts = new Map<TGroup, TPart[]>();
  traced.forEach((group, part) => {
    const own = ownParts.get(group);
    if (own === undefined) ownParts.set(group, [part]);
    else own.push(part);
  });
  return new Map(
    [...traced].filter(([, group]) => isKept(group, ownParts.get(group) ?? [], isReversal)),
  );
};
