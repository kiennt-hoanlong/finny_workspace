import { ECashFlowDirection } from '@finny/shared';
import { oppositeDirection } from './cash-flow-line.rules';

/** A group of cash lines, of an entry or of its reversal, as far as which goes with which. */
export interface IMirroredGroup {
  /** `cashFlowGroupKey`. */
  key: string;
  journalLineId: string;
  /** The pair its line is of, or the number of the line: an amendment may change both. */
  place: number;
  cashAccountId: string;
  /** By account code. */
  contraAccountIds: readonly string[];
  contraPartnerId: string | null;
  direction: ECashFlowDirection;
  /** Of every part. */
  amount: number;
  /** What its parts put under which line of B03. */
  report: string;
  /** Its cash lines: a group an amendment keeps has the same ones (data-design 3.6). */
  parts: readonly { id: string }[];
  /**
   * The lines its money was cut from, by their numbers. The lines of an original do not change while
   * it is reversed, and a reversal keeps their numbers: of two payments alike, this tells which one.
   */
  origin: string;
}

/** By the key of a group of the original: the one of the reversal that turned it around. */
export type TKnownMirrors = ReadonlyMap<string, Pick<IMirroredGroup, 'journalLineId' | 'parts'>>;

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

const hasSamePartner: TClue = (group, original) =>
  group.contraPartnerId === original.contraPartnerId;
const hasSameOrigin: TClue = (group, original) => group.origin === original.origin;
const hasSameReport: TClue = (group, original) => group.report === original.report;
const hasSamePlace: TClue = (group, original) => group.place === original.place;

/**
 * M-18: which group of the original each group of its reversal turns around. One left out moves money
 * an amendment gave the reversal, and is its own. A group is told by its money, since an amendment
 * numbers the lines and the pairs again; of groups that move the same, those known to go together
 * from before, by their cash lines and then by the line of the entry, then those cut from the same
 * lines, then those that report the same, then those at the same place, then in their order. Those
 * with the same partner are looked at first.
 */
export const pairMirrorGroups = <TGroup extends IMirroredGroup>(
  reversal: readonly TGroup[],
  original: readonly TGroup[],
  known: TKnownMirrors = new Map(),
): Map<TGroup, TGroup> => {
  const isKept: TClue = (group, turned) =>
    known.get(turned.key)?.parts.some(({ id }) => group.parts.some((part) => part.id === id)) ??
    false;
  const isKnown: TClue = (group, turned) =>
    known.get(turned.key)?.journalLineId === group.journalLineId;
  const others: TClue[] = [
    both(hasSameReport, hasSameOrigin),
    both(hasSameReport, hasSamePlace),
    hasSameReport,
    hasSamePlace,
    () => true,
  ];
  const clues = [
    isKept,
    both(isKnown, hasSamePartner),
    isKnown,
    ...others.map((clue) => both(clue, hasSamePartner)),
    ...others,
  ];
  const pairs = new Map<TGroup, TGroup>();
  const taken = new Set<TGroup>();
  clues.forEach((isLikely) => {
    reversal.forEach((group) => {
      if (pairs.has(group)) return;
      const turned = original.find(
        (other) => !taken.has(other) && turnsAround(group, other) && isLikely(group, other),
      );
      if (turned === undefined) return;
      pairs.set(group, turned);
      taken.add(turned);
    });
  });
  return pairs;
};
