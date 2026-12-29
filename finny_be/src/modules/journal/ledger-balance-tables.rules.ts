import {
  EBalanceNature,
  ELedgerPartyKind,
  IBalanceFigures,
  IBalanceRowFigures,
  ICodedRef,
  ILedgerParty,
  IPartyBalanceRow,
  isDualBalanceAccount,
  ITrialBalanceRow,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { ITreeNode, orderDepthFirst } from '../../common/rules/tree';
import { IBalanceUnit, IMovements } from './ledger-balance-units.rules';
import { IBalanceAccount, partyDimensionOf } from './ledger-balance.rules';

const FOREIGN_DECIMALS = 2;
const ZERO = new Prisma.Decimal(0);

/** The items by what `keyOf` says of them, each group in the order of `items`. */
const groupInto = <TItem, TKey>(
  items: readonly TItem[],
  keyOf: (item: TItem) => TKey,
): Map<TKey, TItem[]> => {
  const groups = new Map<TKey, TItem[]>();
  items.forEach((item) => {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, [item]);
    } else {
      group.push(item);
    }
  });
  return groups;
};

type TFigures = Record<keyof IBalanceFigures, Prisma.Decimal>;

/** The six figures of a row before they are written out, in dong and in the currency asked for. */
interface IFigurePair {
  dong: TFigures;
  foreign: TFigures;
}

const FIGURE_NAMES = [
  'openingDebit',
  'openingCredit',
  'periodDebit',
  'periodCredit',
  'closingDebit',
  'closingCredit',
] as const satisfies readonly (keyof IBalanceFigures)[];

const mapFigures = <TValue>(
  toValue: (name: keyof IBalanceFigures) => TValue,
): Record<keyof IBalanceFigures, TValue> => ({
  openingDebit: toValue('openingDebit'),
  openingCredit: toValue('openingCredit'),
  periodDebit: toValue('periodDebit'),
  periodCredit: toValue('periodCredit'),
  closingDebit: toValue('closingDebit'),
  closingCredit: toValue('closingCredit'),
});

const NO_FIGURES: TFigures = mapFigures(() => ZERO);
const NOTHING: IFigurePair = { dong: NO_FIGURES, foreign: NO_FIGURES };

/** Opening and closing each on the one side they stand on; the movements keep both. */
const netFigures = (figures: TFigures): TFigures => {
  const opening = figures.openingDebit.minus(figures.openingCredit);
  const closing = figures.closingDebit.minus(figures.closingCredit);
  return {
    ...figures,
    openingDebit: Prisma.Decimal.max(opening, ZERO),
    openingCredit: Prisma.Decimal.max(opening.negated(), ZERO),
    closingDebit: Prisma.Decimal.max(closing, ZERO),
    closingCredit: Prisma.Decimal.max(closing.negated(), ZERO),
  };
};

const netPair = ({ dong, foreign }: IFigurePair): IFigurePair => ({
  dong: netFigures(dong),
  foreign: netFigures(foreign),
});

const toFigures = ({ opening, period }: IMovements): TFigures =>
  netFigures({
    openingDebit: opening.debit,
    openingCredit: opening.credit,
    periodDebit: period.debit,
    periodCredit: period.credit,
    closingDebit: opening.debit.plus(period.debit),
    closingCredit: opening.credit.plus(period.credit),
  });

const toFigurePair = ({ dong, foreign }: IBalanceUnit): IFigurePair => ({
  dong: toFigures(dong),
  foreign: toFigures(foreign),
});

const addUp = (pairs: readonly IFigurePair[]): IFigurePair => {
  const sumOf = (part: keyof IFigurePair): TFigures =>
    pairs.reduce(
      (total, pair) => mapFigures((name) => total[name].plus(pair[part][name])),
      NO_FIGURES,
    );
  return { dong: sumOf('dong'), foreign: sumOf('foreign') };
};

const hasFigure = ({ dong, foreign }: IFigurePair): boolean =>
  FIGURE_NAMES.some((name) => !dong[name].isZero() || !foreign[name].isZero());

const toRowFigures = (
  { dong, foreign }: IFigurePair,
  showsForeign: boolean,
): IBalanceRowFigures => ({
  ...mapFigures((name) => dong[name].toNumber()),
  foreign: showsForeign ? mapFigures((name) => foreign[name].toFixed(FOREIGN_DECIMALS)) : null,
});

/** What says on which sides the balance of an account stands, and under which parent. */
export interface IBalanceTreeAccount
  extends ITreeNode, Pick<IBalanceAccount, 'tracksPartner' | 'requiresEmployee'> {
  /** "Tính chất số dư". */
  balanceNature: EBalanceNature | null;
}

interface IAccountFigures {
  figuresOf: (accountId: string) => IFigurePair;
  /** Of the accounts at the top: every other one already counts in its parent. */
  total: IFigurePair;
}

/**
 * The figures of each account of `tree` (from `orderDepthFirst`): what is posted on itself (4111,
 * or an account that had entries before it had children, QT-34) and what its children have.
 *
 * QT-73, Bảng 3.5: a dual account keeps both sides. Nothing is set off between its parties, between
 * its children, or between them and what is posted on itself, which is one balance where the
 * account has no party. Any other account stands on one side, whatever its nature says.
 */
const composeAccountFigures = (
  tree: readonly { node: IBalanceTreeAccount; depth: number }[],
  units: readonly IBalanceUnit[],
): IAccountFigures => {
  const own = groupInto(units, ({ accountId }) => accountId);
  const childrenOf = groupInto(tree, ({ node }) => node.parentId);
  const figures = new Map<string, IFigurePair>();
  const figuresOf = (accountId: string): IFigurePair => figures.get(accountId) ?? NOTHING;
  // From the leaves up: every child comes after its parent in `tree`. An account without a figure is
  // passed over, as the table by party goes through the tree once for each party.
  tree.toReversed().forEach(({ node }) => {
    const ownUnits = own.get(node.id) ?? [];
    const ofChildren = (childrenOf.get(node.id) ?? []).flatMap(
      (child) => figures.get(child.node.id) ?? [],
    );
    if (ownUnits.length === 0 && ofChildren.length === 0) {
      return;
    }
    const posted = addUp(ownUnits.map(toFigurePair));
    const sides = addUp([
      partyDimensionOf(node) === null ? netPair(posted) : posted,
      ...ofChildren,
    ]);
    figures.set(node.id, isDualBalanceAccount(node) ? sides : netPair(sides));
  });
  const roots = tree.filter(({ depth }) => depth === 0);
  return { figuresOf, total: addUp(roots.map(({ node }) => figuresOf(node.id))) };
};

export interface ITrialBalanceAccount extends ICodedRef, IBalanceTreeAccount {
  isActive: boolean;
}

export interface ITableOptions {
  showsForeign: boolean;
  /** Also the rows without a figure. */
  includeZero: boolean;
}

export interface IBalanceTable<TRow> {
  rows: TRow[];
  total: IBalanceRowFigures;
}

/**
 * Route 5.2 (UC 4.8 bước 1 to 4). `accounts`: the chart of the company, by code. An account in use
 * hangs under all its parents, a stopped one shows only while it has a figure.
 */
export const composeTrialBalance = (
  accounts: readonly ITrialBalanceAccount[],
  units: readonly IBalanceUnit[],
  { showsForeign, includeZero }: ITableOptions,
): IBalanceTable<ITrialBalanceRow> => {
  const tree = orderDepthFirst(accounts);
  const { figuresOf, total } = composeAccountFigures(tree, units);
  const shown = new Set<string>();
  // From the leaves up, so that the parents of a row are always there.
  tree.toReversed().forEach(({ node: { id, parentId, isActive } }) => {
    if (hasFigure(figuresOf(id)) || (includeZero && isActive)) {
      shown.add(id);
    }
    if (shown.has(id) && parentId !== null) {
      shown.add(parentId);
    }
  });
  const rows = tree
    .filter(({ node }) => shown.has(node.id))
    .map(({ node, depth }): ITrialBalanceRow => ({
      account: { id: node.id, code: node.code, name: node.name },
      parentId: depth === 0 ? null : node.parentId,
      level: depth + 1,
      tracksParty: partyDimensionOf(node) !== null,
      ...toRowFigures(figuresOf(node.id), showsForeign),
    }));
  return { rows, total: toRowFigures(total, showsForeign) };
};

/** What the table of one account is made of. */
export interface IPartyTableFacts {
  /** The account and those under it, by code. */
  accounts: readonly IBalanceTreeAccount[];
  units: readonly IBalanceUnit[];
  /** Everyone the units are of, by name. */
  parties: readonly ILedgerParty[];
}

export interface IPartyTableOptions extends ITableOptions {
  /** QT-59 d: one row stands for every employee. */
  hidesEmployees: boolean;
  /** Only the parties of this kind, without the row of what has no party. */
  partyKind?: ELedgerPartyKind;
}

interface IPartyRow {
  party: ILedgerParty | null;
  payrollMasked: boolean;
  figures: IFigurePair;
}

/** By code; what has no name of its own to show comes last. */
const comparePartyRows = (a: IPartyRow, b: IPartyRow): number => {
  if (a.party === null || b.party === null) {
    return Number(a.party === null) - Number(b.party === null);
  }
  return a.party.code < b.party.code ? -1 : Number(a.party.code > b.party.code);
};

/**
 * Route 5.3 (UC 4.8 bước 5). A row has what the account would have if its party were alone on it.
 * The total is the row of the account in the trial balance (QT-35). The rows add up to it where the
 * account and those under it are dual; any other one sets its parties off against each other.
 */
export const composePartyBalances = (
  { accounts, units, parties }: IPartyTableFacts,
  { showsForeign, includeZero, hidesEmployees, partyKind }: IPartyTableOptions,
): IBalanceTable<IPartyBalanceRow> => {
  const tree = orderDepthFirst(accounts);
  const figuresFor = (some: readonly IBalanceUnit[]): IFigurePair =>
    composeAccountFigures(tree, some).total;
  const nameOf = new Map(parties.map((party) => [`${party.kind}:${party.id}`, party]));
  const isHidden = ({ party }: IBalanceUnit): boolean =>
    hidesEmployees && party?.kind === ELedgerPartyKind.Employee;
  const kept = units.filter(({ party }) => partyKind === undefined || party?.kind === partyKind);
  const groups = groupInto(kept, (unit) => {
    if (isHidden(unit)) {
      return 'HIDDEN';
    }
    return unit.party === null ? null : `${unit.party.kind}:${unit.party.id}`;
  });
  const rows = [...groups]
    .map(([key, group]): IPartyRow => ({
      party: key === null ? null : (nameOf.get(key) ?? null),
      payrollMasked: key === 'HIDDEN',
      figures: figuresFor(group),
    }))
    .filter(
      ({ party, payrollMasked, figures }) =>
        hasFigure(figures) || (includeZero && (party !== null || payrollMasked)),
    )
    .toSorted(comparePartyRows);
  return {
    rows: rows.map(({ party, payrollMasked, figures }) => ({
      party,
      payrollMasked,
      ...toRowFigures(figures, showsForeign),
    })),
    total: toRowFigures(figuresFor(kept), showsForeign),
  };
};
