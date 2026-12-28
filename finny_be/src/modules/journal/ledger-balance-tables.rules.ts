import {
  EBalanceNature,
  ELedgerPartyKind,
  IBalanceFigures,
  IBalanceRowFigures,
  ICodedRef,
  ILedgerParty,
  IPartyBalanceRow,
  ITrialBalanceRow,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { orderDepthFirst } from '../../common/rules/tree';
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

/** The balance of a unit is on one side; its movements keep both. */
const toFigures = ({ opening, period }: IMovements): TFigures => {
  const before = opening.debit.minus(opening.credit);
  const after = before.plus(period.debit).minus(period.credit);
  return {
    openingDebit: Prisma.Decimal.max(before, ZERO),
    openingCredit: Prisma.Decimal.max(before.negated(), ZERO),
    periodDebit: period.debit,
    periodCredit: period.credit,
    closingDebit: Prisma.Decimal.max(after, ZERO),
    closingCredit: Prisma.Decimal.max(after.negated(), ZERO),
  };
};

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

/** QT-73 Bảng 3.5: a non-dual parent nets opening and closing to one side after summing children. */
const netBalanceFigures = (figures: TFigures): TFigures => {
  const openingNet = figures.openingDebit.minus(figures.openingCredit);
  const closingNet = figures.closingDebit.minus(figures.closingCredit);
  return {
    openingDebit: Prisma.Decimal.max(openingNet, ZERO),
    openingCredit: Prisma.Decimal.max(openingNet.negated(), ZERO),
    periodDebit: figures.periodDebit,
    periodCredit: figures.periodCredit,
    closingDebit: Prisma.Decimal.max(closingNet, ZERO),
    closingCredit: Prisma.Decimal.max(closingNet.negated(), ZERO),
  };
};

const netPair = (pair: IFigurePair): IFigurePair => ({
  dong: netBalanceFigures(pair.dong),
  foreign: netBalanceFigures(pair.foreign),
});

const toRowFigures = (
  { dong, foreign }: IFigurePair,
  showsForeign: boolean,
): IBalanceRowFigures => ({
  ...mapFigures((name) => dong[name].toNumber()),
  foreign: showsForeign ? mapFigures((name) => foreign[name].toFixed(FOREIGN_DECIMALS)) : null,
});

export interface ITrialBalanceAccount
  extends ICodedRef, Pick<IBalanceAccount, 'tracksPartner' | 'requiresEmployee'> {
  parentId: string | null;
  isActive: boolean;
  balanceNature: EBalanceNature | null;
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
 * Route 5.2 (UC 4.8 bước 1 to 4). `accounts`: the chart of the company, by code. Each side of a
 * parent adds up that side of its children, and of its own units for 4111 (QT-34, QT-73), so a
 * parent never sets one child off against another. An account in use hangs under all its parents,
 * a stopped one shows only while it has a figure.
 */
export const composeTrialBalance = (
  accounts: readonly ITrialBalanceAccount[],
  units: readonly IBalanceUnit[],
  { showsForeign, includeZero }: ITableOptions,
): IBalanceTable<ITrialBalanceRow> => {
  const ordered = orderDepthFirst(accounts);
  const own = groupInto(units, ({ accountId }) => accountId);
  const figuresOf = new Map<string, IFigurePair>();
  const shown = new Set<string>();
  const childrenOf = groupInto(ordered, ({ node }) => node.parentId);
  // From the leaves up: every child comes after its parent in `ordered`.
  ordered.toReversed().forEach(({ node }) => {
    const children = childrenOf.get(node.id) ?? [];
    const raw = addUp([
      ...(own.get(node.id) ?? []).map(toFigurePair),
      ...children.flatMap((child) => figuresOf.get(child.node.id) ?? []),
    ]);
    const figures = node.balanceNature === EBalanceNature.Both ? raw : netPair(raw);
    figuresOf.set(node.id, figures);
    const isShown =
      hasFigure(figures) ||
      (includeZero && node.isActive) ||
      children.some((child) => shown.has(child.node.id));
    if (isShown) {
      shown.add(node.id);
    }
  });
  const rows = ordered.flatMap(({ node, depth }): ITrialBalanceRow[] => {
    const figures = figuresOf.get(node.id);
    return figures === undefined || !shown.has(node.id)
      ? []
      : [
          {
            account: { id: node.id, code: node.code, name: node.name },
            parentId: depth === 0 ? null : node.parentId,
            level: depth + 1,
            tracksParty: partyDimensionOf(node) !== null,
            ...toRowFigures(figures, showsForeign),
          },
        ];
  });
  const roots = ordered.flatMap(({ node, depth }) =>
    depth === 0 ? (figuresOf.get(node.id) ?? []) : [],
  );
  return { rows, total: toRowFigures(addUp(roots), showsForeign) };
};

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
 * Route 5.3 (UC 4.8 bước 5). `units`: those of the account and of the accounts under it. A row adds
 * up what its party has on each of them side by side, as the row of the account does in the trial
 * balance: the two always come to the same total (QT-35).
 */
export const composePartyBalances = (
  units: readonly IBalanceUnit[],
  parties: readonly ILedgerParty[],
  { showsForeign, includeZero, hidesEmployees, partyKind }: IPartyTableOptions,
): IBalanceTable<IPartyBalanceRow> => {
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
      figures: addUp(group.map(toFigurePair)),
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
    total: toRowFigures(addUp(rows.map(({ figures }) => figures)), showsForeign),
  };
};
