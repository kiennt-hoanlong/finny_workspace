import {
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  ICashFlowOverrideInput,
  ICashLinePlace,
  matchCashFlowChoices,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { ICashFlowClass, isCashAccount } from '../cash-flow-mappings/cash-flow-mapping.rules';
import { ICashFlowLineGroup } from './cash-flow-line-group';
import { hasForeignAmount } from './journal-exchange-difference.rules';
import { joinAccountCodes, splitIntoPairs } from './journal-pairs.rules';

/** A line of the entry as far as its cash lines are concerned. Amounts are whole dong. */
export interface ICashFlowSourceLine {
  lineNo: number;
  pairNo: number | null;
  accountId: string;
  accountCode: string;
  debit: number;
  credit: number;
  partnerId: string | null;
  /** `movesDongAlone`; it says nothing of an entry in dong. */
  isDongAlone: boolean;
}

/** A line of an entry as far as the money it moves goes. */
interface IMoneyLine {
  id: string;
  pairNo: number | null;
  accountId: string;
  debit: Prisma.Decimal;
  credit: Prisma.Decimal;
  foreignAmount: Prisma.Decimal | null;
  partnerId: string | null;
}

/** What the cash lines of an entry are made of. */
interface IMoneyEntry {
  currencyCode: string;
  /** The mapping has rows for one template. */
  templateId: string | null;
  lines: readonly IMoneyLine[];
}

const isSameMoneyLine = (a: IMoneyLine, b: IMoneyLine | undefined): boolean =>
  b !== undefined &&
  a.id === b.id &&
  a.pairNo === b.pairNo &&
  a.accountId === b.accountId &&
  a.debit.equals(b.debit) &&
  a.credit.equals(b.credit) &&
  // How much of the currency moves changes no indicator, only whether any does.
  hasForeignAmount(a.foreignAmount) === hasForeignAmount(b.foreignAmount) &&
  a.partnerId === b.partnerId;

/** Whether an amendment left everything the cash lines are made of as it was. */
export const movesSameMoney = (before: IMoneyEntry, after: IMoneyEntry): boolean =>
  before.currencyCode === after.currencyCode &&
  before.templateId === after.templateId &&
  before.lines.length === after.lines.length &&
  before.lines.every((line, index) => isSameMoneyLine(line, after.lines[index]));

/** Data-design 3.6 step 1: the share of one cash line that one contra line accounts for. */
export interface ICashFlowPart {
  cashLineNo: number;
  direction: ECashFlowDirection;
  contraLineNo: number;
  contraAccountId: string;
  contraAccountCode: string;
  contraPartnerId: string | null;
  amount: number;
}

/**
 * Data-design 3.6 step 1 (QT-78 b): each cash line cut by its contra lines. It reads the one split
 * into pairs of `splitIntoPairs`, so that the cash lines tell the story the contra accounts tell.
 * A move between two cash accounts gives a part to each of them.
 */
export const splitCashFlowParts = (lines: readonly ICashFlowSourceLine[]): ICashFlowPart[] => {
  const byLineNo = new Map(lines.map((line) => [line.lineNo, line]));
  const partOf = (
    cash: ICashFlowSourceLine,
    contra: ICashFlowSourceLine,
    direction: ECashFlowDirection,
    amount: number,
  ): ICashFlowPart => ({
    cashLineNo: cash.lineNo,
    direction,
    contraLineNo: contra.lineNo,
    contraAccountId: contra.accountId,
    contraAccountCode: contra.accountCode,
    contraPartnerId: contra.partnerId,
    amount,
  });
  return splitIntoPairs(lines)
    .flatMap(({ debitLineNo, creditLineNo, amount }) => {
      const debit = byLineNo.get(debitLineNo);
      const credit = byLineNo.get(creditLineNo);
      if (debit === undefined || credit === undefined) return [];
      return [
        ...(isCashAccount(debit.accountCode)
          ? [partOf(debit, credit, ECashFlowDirection.In, amount)]
          : []),
        ...(isCashAccount(credit.accountCode)
          ? [partOf(credit, debit, ECashFlowDirection.Out, amount)]
          : []),
      ];
    })
    .sort((a, b) => a.cashLineNo - b.cashLineNo || a.contraLineNo - b.contraLineNo);
};

export interface IClassifiedCashFlowPart extends ICashFlowPart, ICashFlowClass {
  /** `isInternalPartner` of its partner. */
  isInternal: boolean;
  /** Under line 61 by the rule on exchange differences, and not by a row of the mapping. */
  isByCurrencyRule: boolean;
}

/** What a group reports without its amount. */
type TIndicator = Pick<ICashFlowClass, 'classification' | 'indicatorId'>;

/** A group of before that parts of the entry stay in (`findKeptGroups`). */
type TKeptGroup = Pick<ICashFlowLineGroup, 'key' | 'origin' | 'sources' | 'parts'>;

/** One cash line of `cash_flow_lines`, before it is saved. */
export interface ICashFlowGroup {
  cashLineNo: number;
  /** From 1 within its cash line, in the order of its first part. */
  groupNo: number;
  direction: ECashFlowDirection;
  amount: number;
  /** By account code. */
  contraAccountIds: string[];
  contraAccountText: string;
  /** The partner of all its parts, or one that has their mark: `composePartner`. */
  contraPartnerId: string | null;
  /** Money within the group of companies. */
  isInternal: boolean;
  /** What the mapping of FIN-02 gives. */
  auto: TIndicator;
  /** What is kept: the mapping, or the indicator the author chose (QT-79). */
  classification: ECashFlowClassification;
  indicatorId: string | null;
  source: ECashFlowIndicatorSource;
  parts: IClassifiedCashFlowPart[];
  /** The group of before it goes on as. A split has its indicators in the parts of that one. */
  kept: TKeptGroup | null;
}

/** The parts of one key are one cash line, whoever their partners are (QT-78 b). */
const groupKeyOf = (part: IClassifiedCashFlowPart, kept: TKeptGroup | null): string => {
  const what = kept === null ? [part.classification, part.indicatorId ?? ''] : [kept.key];
  return [part.cashLineNo, ...what, part.isInternal].join('|');
};

const { Accountant, Auto } = ECashFlowIndicatorSource;

const compareCodes = (a: { code: string }, b: { code: string }): number => {
  if (a.code === b.code) return 0;
  return a.code < b.code ? -1 : 1;
};

/**
 * What the mapping gives a group. It gave one indicator to every part of a group kept from before;
 * changed since, it may have several for them now, and the group goes on with the one it had. So
 * does a group nobody chose an indicator for: kept in a reversal, it has the one of its original.
 */
const composeAuto = (
  { classification, indicatorId }: TIndicator,
  parts: readonly TIndicator[],
  kept: TKeptGroup | null,
): TIndicator => {
  const [before] = kept?.parts ?? [];
  const isOne = parts.every(
    (part) => part.classification === classification && part.indicatorId === indicatorId,
  );
  return before === undefined || (isOne && before.source === Accountant)
    ? { classification, indicatorId }
    : { classification: before.autoClassification, indicatorId: before.autoIndicatorId };
};

/**
 * The partner a cash line is saved with, which its mark is read from. Several companies of the group
 * are there by the first of them; several others by none, so that none of them speaks for the rest.
 */
const composePartner = (
  { contraPartnerId, isInternal }: IClassifiedCashFlowPart,
  parts: readonly IClassifiedCashFlowPart[],
): string | null =>
  isInternal || parts.every((part) => part.contraPartnerId === contraPartnerId)
    ? contraPartnerId
    : null;

const toGroup = (
  parts: IClassifiedCashFlowPart[],
  groupNo: number,
  kept: TKeptGroup | null,
): ICashFlowGroup => {
  const [first] = parts;
  if (first === undefined) {
    throw new Error('A cash line group has at least one part');
  }
  const auto = composeAuto(first, parts, kept);
  const chosen = kept?.parts.find(({ source }) => source === Accountant);
  const accounts = parts
    .map(({ contraAccountId: id, contraAccountCode: code }) => ({ id, code }))
    .sort(compareCodes);
  return {
    cashLineNo: first.cashLineNo,
    groupNo,
    direction: first.direction,
    amount: parts.reduce((total, { amount }) => total + amount, 0),
    contraAccountIds: [...new Set(accounts.map(({ id }) => id))],
    contraAccountText: joinAccountCodes(accounts.map(({ code }) => code)),
    contraPartnerId: composePartner(first, parts),
    isInternal: first.isInternal,
    auto,
    // "Không tính" chosen on route 6.2 stays as well: `indicatorId` is then `null`.
    classification: chosen?.classification ?? auto.classification,
    indicatorId: chosen === undefined ? auto.indicatorId : chosen.indicatorId,
    source: chosen === undefined ? Auto : Accountant,
    parts,
    kept,
  };
};

/**
 * Data-design 3.6 step 3, by QT-78 b: the parts of a line of 111, 112, 113 that go to the same
 * indicator make one cash line, but for money within the group of companies, which is never put
 * with other money. Có 1121 11.000.000 / Nợ 6427 10.000.000, Nợ 1331 1.000.000 is one cash line of
 * 11.000.000 when both contra accounts map to the same indicator. `kept`: the parts that stay in
 * the group they were in, whatever they map to.
 */
export const groupCashFlowParts = (
  parts: readonly IClassifiedCashFlowPart[],
  kept: ReadonlyMap<IClassifiedCashFlowPart, TKeptGroup> = new Map(),
): ICashFlowGroup[] => {
  const groups = new Map<string, { own: IClassifiedCashFlowPart[]; before: TKeptGroup | null }>();
  parts.forEach((part) => {
    const before = kept.get(part) ?? null;
    const key = groupKeyOf(part, before);
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, { own: [part], before });
    } else {
      group.own.push(part);
    }
  });
  const counters = new Map<number, number>();
  return [...groups.values()].map(({ own, before }) => {
    const cashLineNo = own[0]?.cashLineNo ?? 0;
    const groupNo = (counters.get(cashLineNo) ?? 0) + 1;
    counters.set(cashLineNo, groupNo);
    return toGroup(own, groupNo, before);
  });
};

/** An indicator the author chose for one group (Bảng 4.2b row 18, QT-79). */
export interface ICashFlowChoice extends Omit<ICashFlowOverrideInput, 'indicatorId'> {
  /**
   * `null`: "Không tính". Only an accountant on a posted entry chooses it (route 6.2); the form of
   * a draft chooses an indicator.
   */
  indicatorId: string | null;
}

/**
 * The cash lines of an entry with the choice each of them has now, of those the form of a draft
 * sends. `lineNoOf`: the line of the entry a cash line is of.
 */
export const matchChoicesOfEntry = <TCashLine extends ICashLinePlace>(
  cashLines: readonly TCashLine[],
  lineNoOf: (cashLine: TCashLine) => number,
  choices: readonly ICashFlowChoice[],
): Map<TCashLine, ICashFlowChoice> => {
  const lineNos = [...new Set(choices.map(({ lineNo }) => lineNo))];
  return new Map(
    lineNos.flatMap((lineNo) => [
      ...matchCashFlowChoices(
        cashLines.filter((cashLine) => lineNoOf(cashLine) === lineNo),
        choices.filter((choice) => choice.lineNo === lineNo),
      ),
    ]),
  );
};

/**
 * The indicators the form of a draft sends, each for the group it was chosen for; one for a group
 * the lines no longer give is dropped with it, as the form says (`matchCashFlowChoices`).
 */
export const applyCashFlowChoices = (
  groups: readonly ICashFlowGroup[],
  choices: readonly ICashFlowChoice[],
): ICashFlowGroup[] => {
  const choiceOf = matchChoicesOfEntry(groups, ({ cashLineNo }) => cashLineNo, choices);
  return groups.map((group) => {
    const choice = choiceOf.get(group);
    if (choice === undefined) {
      return group;
    }
    return {
      ...group,
      classification:
        choice.indicatorId === null
          ? ECashFlowClassification.Excluded
          : ECashFlowClassification.Classified,
      indicatorId: choice.indicatorId,
      source: ECashFlowIndicatorSource.Accountant,
    };
  });
};
