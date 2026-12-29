import { ECashFlowIndicatorSource } from '@finny/shared';
import { ICashFlowLineGroup } from './cash-flow-line-group';
import { ICashFlowPart } from './journal-cash-flow.rules';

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
  'key' | 'lineNo' | 'contraAccountIds' | 'contraPartnerId' | 'direction' | 'amount' | 'parts'
> {
  /** The contra lines it stood for that are still in the entry, whatever they say now. */
  contraLineNos: readonly number[];
}

/** What a cash line moves against one account for one partner, on however many contra lines. */
interface IPayment<TPart extends ICashFlowPart> extends Pick<
  ICashFlowPart,
  'cashLineNo' | 'contraAccountId' | 'contraPartnerId'
> {
  parts: TPart[];
}

type TPayment = IPayment<ICashFlowPart>;

/**
 * The groups whose line is still there, on the same cash account, with the numbers the lines have
 * now. A cash line has all it moves for one partner against one account in one group, so the account
 * and the partner a contra line had tell which one stood for it. The `sources` of a group do not:
 * those of a reversal have the numbers of its original.
 */
export const renumberGroups = (
  groups: readonly ICashFlowLineGroup[],
  linesBefore: readonly IEntryLine[],
  lines: readonly IEntryLine[],
): (ICashFlowLineGroup & IEarlierGroup)[] => {
  const lineById = new Map(lines.map((line) => [line.id, line]));
  return groups.flatMap((group) => {
    const line = lineById.get(group.journalLineId);
    if (line?.accountId !== group.cashAccountId) {
      return [];
    }
    const contraLineNos = linesBefore
      .filter(
        ({ accountId, partnerId }) =>
          group.contraAccountIds.includes(accountId) && partnerId === group.contraPartnerId,
      )
      .flatMap(({ id }) => lineById.get(id)?.lineNo ?? []);
    return [{ ...group, lineNo: line.lineNo, contraLineNos }];
  });
};

/** Whether an accountant split the group into parts (QT-79 c). */
export const isSplitGroup = ({ parts }: Pick<ICashFlowLineGroup, 'parts'>): boolean =>
  parts.length > 1;

const isChosen = ({ parts }: IEarlierGroup): boolean =>
  parts.some(({ source }) => source === ECashFlowIndicatorSource.Accountant);

/** Whether an accountant chose one indicator for the whole group. */
const hasChoice = (group: IEarlierGroup): boolean => isChosen(group) && !isSplitGroup(group);

const toPayments = <TPart extends ICashFlowPart>(parts: readonly TPart[]): IPayment<TPart>[] => {
  const payments = new Map<string, IPayment<TPart>>();
  parts.forEach((part) => {
    const { cashLineNo, contraAccountId, contraPartnerId } = part;
    const key = [cashLineNo, contraAccountId, contraPartnerId ?? ''].join(' ');
    const others = payments.get(key)?.parts ?? [];
    payments.set(key, { cashLineNo, contraAccountId, contraPartnerId, parts: [...others, part] });
  });
  return [...payments.values()];
};

/** Whether the group had money of the cash line of the payment against its account. */
const isAgainst = (group: IEarlierGroup, { cashLineNo, contraAccountId }: TPayment): boolean =>
  group.lineNo === cashLineNo && group.contraAccountIds.includes(contraAccountId);

const hasLineOf = (payment: TPayment, group: IEarlierGroup): boolean =>
  isAgainst(group, payment) &&
  payment.parts.some(({ contraLineNo }) => group.contraLineNos.includes(contraLineNo));

const isToSamePartner = (payment: TPayment, group: IEarlierGroup): boolean =>
  payment.contraPartnerId === group.contraPartnerId;

/**
 * What tells that a payment goes on with a group of before, the surest first. A choice was made for
 * the payment of a partner, so the same partner comes first. With another one now, the payment goes
 * on with the group its own lines were in. Either may find several, two partners of a draft being
 * one since they were merged: then the one an indicator was chosen for. New to its cash line, the
 * payment stands for one that cash line has no more.
 */
const composeClues = (
  payments: readonly TPayment[],
  earlier: readonly IEarlierGroup[],
): ((payment: TPayment, group: IEarlierGroup) => boolean)[] => {
  const isNew = (payment: TPayment): boolean => !earlier.some((group) => hasLineOf(payment, group));
  const isGone = (group: IEarlierGroup, contraAccountId: string): boolean =>
    !payments.some(
      (payment) => payment.contraAccountId === contraAccountId && hasLineOf(payment, group),
    );
  return [
    (payment, group) => hasChoice(group) && isToSamePartner(payment, group),
    isToSamePartner,
    (payment, group) => hasChoice(group) && hasLineOf(payment, group),
    hasLineOf,
    (payment, group) => isNew(payment) && isGone(group, payment.contraAccountId),
  ];
};

/**
 * Which group of before each part goes on with, by the surest of the clues. Against one account a
 * group goes on as one payment, so that what was chosen for it reaches no other. Its own lines may
 * go to several partners, though: an indicator chosen for all of them stays with each.
 */
const traceParts = <TPart extends ICashFlowPart, TGroup extends IEarlierGroup>(
  parts: readonly TPart[],
  earlier: readonly TGroup[],
): Map<TPart, TGroup> => {
  const payments = toPayments(parts);
  const traced = new Map<TPart, TGroup>();
  const takers = new Map<string, TPayment>();
  composeClues(payments, earlier).forEach((isLikely) => {
    payments.forEach((payment) => {
      const takenKeyOf = ({ key }: TGroup): string => `${key} ${payment.contraAccountId}`;
      const isFree = (group: TGroup): boolean => {
        const taker = takers.get(takenKeyOf(group));
        const isShared = hasChoice(group) && hasLineOf(payment, group);
        return taker === undefined || (isShared && hasLineOf(taker, group));
      };
      if (payment.parts.some((part) => traced.has(part))) return;
      // The clue last: it reads the whole entry, for each of what may be 500 payments.
      const found = earlier.find(
        (group) => isAgainst(group, payment) && isFree(group) && isLikely(payment, group),
      );
      if (found === undefined) return;
      payment.parts.forEach((part) => traced.set(part, found));
      takers.set(takenKeyOf(found), takers.get(takenKeyOf(found)) ?? payment);
    });
  });
  return traced;
};

const hasItsAccounts = (group: IEarlierGroup, own: readonly ICashFlowPart[]): boolean => {
  const accountIds = new Set(own.map(({ contraAccountId }) => contraAccountId));
  return group.contraAccountIds.every((id) => accountIds.has(id));
};

const movesItsMoney = (group: IEarlierGroup, own: readonly ICashFlowPart[]): boolean =>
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
  group: IEarlierGroup,
  own: readonly ICashFlowPart[],
  isReversal: boolean,
): boolean => {
  if (!hasItsAccounts(group, own)) {
    return false;
  }
  if (hasChoice(group)) {
    return true;
  }
  return (isChosen(group) || isReversal) && movesItsMoney(group, own);
};

/**
 * The parts of an entry saved again that stay in the group they were in, whatever the mapping makes
 * of them by now: it may have been changed since. The others are for the mapping to group.
 */
export const findKeptGroups = <TPart extends ICashFlowPart, TGroup extends IEarlierGroup>(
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
