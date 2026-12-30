import { ECashFlowDirection } from '@finny/shared';
import { oppositeDirection } from './cash-flow-line.rules';

/** A group of cash lines, of an entry or of its reversal, as far as which goes with which. */
export interface IMirroredGroup {
  /** The pair its line is of, or the number of the line: an amendment may change both. */
  place: number;
  cashAccountId: string;
  /** By account code. */
  contraAccountIds: readonly string[];
  contraPartnerId: string | null;
  /** Money within the group of companies. */
  isInternal: boolean;
  direction: ECashFlowDirection;
  /** Of every part. */
  amount: number;
  /** What its parts put under which line of B03. */
  report: string;
  /**
   * The lines its money was cut from, by their numbers; in a reversal, those of the original, which
   * do not change while it is reversed, or none ('') for money of its own.
   */
  origin: string;
}

/** A cash line is money between accounts (QT-78 b): its partner may be corrected on one side. */
const turnsAround = (group: IMirroredGroup, original: IMirroredGroup): boolean =>
  group.cashAccountId === original.cashAccountId &&
  group.direction === oppositeDirection(original.direction) &&
  group.amount === original.amount &&
  group.contraAccountIds.length === original.contraAccountIds.length &&
  group.contraAccountIds.every((id, index) => id === original.contraAccountIds[index]);

/** What tells apart the groups of one original that move the same money, the surest first. */
type TClue = (group: IMirroredGroup, original: IMirroredGroup) => boolean;

const both =
  (first: TClue, second: TClue): TClue =>
  (group, original) =>
    first(group, original) && second(group, original);

const isAny: TClue = () => true;
const hasSameOrigin: TClue = (group, original) => group.origin === original.origin;
const hasSamePartner: TClue = (group, original) =>
  group.contraPartnerId === original.contraPartnerId;
const hasSameMark: TClue = (group, original) => group.isInternal === original.isInternal;
const hasSameReport: TClue = (group, original) => group.report === original.report;
const hasSamePlace: TClue = (group, original) => group.place === original.place;

/** For money that is not of the lines of any group of the original. */
const CLUES: readonly TClue[] = [hasSamePartner, hasSameMark, isAny].flatMap((clue) => [
  both(clue, both(hasSameReport, hasSamePlace)),
  both(clue, hasSameReport),
  both(clue, hasSamePlace),
  clue,
]);

/**
 * M-18: which group of the original each group of its reversal turns around. One left out moves money
 * an amendment gave the reversal, and is its own. A group is told by its money, since an amendment
 * numbers the lines and the pairs again; of groups that move the same, the one cut from the lines of
 * the original. Money that is that of the original once more, an amendment later, has no such lines:
 * those with the same partner go together first, then those with the same mark, and among them those
 * that report the same, then those at the same place, then in their order.
 */
export const pairMirrorGroups = <TGroup extends IMirroredGroup>(
  reversal: readonly TGroup[],
  original: readonly TGroup[],
): Map<TGroup, TGroup> => {
  const pairs = new Map<TGroup, TGroup>();
  const taken = new Set<TGroup>();
  const pairUp = (isLikely: TClue, others: readonly TGroup[]): void => {
    reversal.forEach((group) => {
      if (pairs.has(group)) return;
      const turned = others.find(
        (other) => !taken.has(other) && turnsAround(group, other) && isLikely(group, other),
      );
      if (turned === undefined) return;
      pairs.set(group, turned);
      taken.add(turned);
    });
  };
  // One whose lines came to have two marks is there in two cash lines: other money is not its.
  const isThere = ({ origin, amount }: TGroup): boolean =>
    reversal
      .filter((group) => group.origin === origin)
      .reduce((total, group) => total + group.amount, 0) === amount;
  pairUp(hasSameOrigin, original);
  const left = original.filter((group) => !isThere(group));
  CLUES.forEach((isLikely) => {
    pairUp(isLikely, left);
  });
  return pairs;
};
