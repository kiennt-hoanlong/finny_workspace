import {
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
} from '@finny/shared';
import { joinAccountCodes, splitIntoPairs } from './journal-pairs.rules';

/** QT-78: the lines of 111, 112 and 113, and of every account under them, are cash lines. */
const CASH_ACCOUNT_PREFIXES: readonly string[] = ['111', '112', '113'];

export const isCashAccount = (accountCode: string): boolean =>
  CASH_ACCOUNT_PREFIXES.some((prefix) => accountCode.startsWith(prefix));

/** A line of the entry as far as its cash lines are concerned. Amounts are whole dong. */
export interface ICashFlowSourceLine {
  lineNo: number;
  pairNo: number | null;
  accountId: string;
  accountCode: string;
  debit: number;
  credit: number;
  partnerId: string | null;
}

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

/** A row of the FIN-02 table that ties a contra account to a B03 line (FIN-02 QT-90). */
export interface ICashFlowMappingRow {
  id: string;
  direction: ECashFlowDirection;
  contraAccountId: string;
  sampleEntryId: string | null;
  reportLineId: string | null;
  isExcluded: boolean;
  /** What the row says, kept with the cash line since the row itself may be deleted. */
  label: string | null;
}

/** Where a part goes on B03, and the row of FIN-02 that sent it there. */
export interface ICashFlowClass {
  classification: ECashFlowClassification;
  /** Set exactly when `classification` is `CLASSIFIED`. */
  indicatorId: string | null;
  mappingRowId: string | null;
  mappingLabel: string | null;
}

export interface ICashFlowMappingTable {
  rows: readonly ICashFlowMappingRow[];
  /** By account id: the account, then the one above it, up to the top of the chart. */
  chains: ReadonlyMap<string, readonly string[]>;
}

const UNCLASSIFIED: ICashFlowClass = {
  classification: ECashFlowClassification.Unclassified,
  indicatorId: null,
  mappingRowId: null,
  mappingLabel: null,
};

/**
 * Data-design 3.6 step 2 (FIN-02 QT-90 d, L7): the row of the same direction made for the contra
 * account or an account above it, and for the template of the entry or for none. A row made for
 * the template wins; then the row of the account nearest the line. No row: "Chưa phân loại"
 * (FIN-02 QT-92).
 */
export const classifyCashFlowPart = (
  part: Pick<ICashFlowPart, 'direction' | 'contraAccountId'>,
  table: ICashFlowMappingTable,
  templateId: string | null,
): ICashFlowClass => {
  const chain = table.chains.get(part.contraAccountId) ?? [part.contraAccountId];
  const depthOf = (accountId: string): number => chain.indexOf(accountId);
  const fitsTemplate = (row: ICashFlowMappingRow): boolean =>
    row.sampleEntryId === null || row.sampleEntryId === templateId;
  const [best] = table.rows
    .filter(
      (row) =>
        row.direction === part.direction && depthOf(row.contraAccountId) >= 0 && fitsTemplate(row),
    )
    .sort(
      (a, b) =>
        Number(b.sampleEntryId !== null) - Number(a.sampleEntryId !== null) ||
        depthOf(a.contraAccountId) - depthOf(b.contraAccountId),
    );
  if (best === undefined) return UNCLASSIFIED;
  const found = { mappingRowId: best.id, mappingLabel: best.label };
  if (best.isExcluded) {
    return { ...found, classification: ECashFlowClassification.Excluded, indicatorId: null };
  }
  return best.reportLineId === null
    ? { ...UNCLASSIFIED, ...found }
    : {
        ...found,
        classification: ECashFlowClassification.Classified,
        indicatorId: best.reportLineId,
      };
};

export interface IClassifiedCashFlowPart extends ICashFlowPart, ICashFlowClass {}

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
  contraPartnerId: string | null;
  /** What the mapping of FIN-02 gives. */
  auto: Pick<ICashFlowClass, 'classification' | 'indicatorId'>;
  /** What is kept: the mapping, or the indicator the author chose (QT-79). */
  classification: ECashFlowClassification;
  indicatorId: string | null;
  source: ECashFlowIndicatorSource;
  parts: IClassifiedCashFlowPart[];
}

const groupKeyOf = (part: IClassifiedCashFlowPart): string =>
  [part.cashLineNo, part.classification, part.indicatorId ?? '', part.contraPartnerId ?? ''].join(
    '|',
  );

const compareCodes = (a: { code: string }, b: { code: string }): number => {
  if (a.code === b.code) return 0;
  return a.code < b.code ? -1 : 1;
};

const toGroup = (parts: IClassifiedCashFlowPart[], groupNo: number): ICashFlowGroup => {
  const [first] = parts;
  if (first === undefined) {
    throw new Error('A cash line group has at least one part');
  }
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
    contraPartnerId: first.contraPartnerId,
    auto: { classification: first.classification, indicatorId: first.indicatorId },
    classification: first.classification,
    indicatorId: first.indicatorId,
    source: ECashFlowIndicatorSource.Auto,
    parts,
  };
};

/**
 * Data-design 3.6 step 3: the parts of a cash line that go to the same indicator for the same
 * partner make one cash line. Có 1121 11.000.000 / Nợ 6427 10.000.000, Nợ 1331 1.000.000 is one
 * cash line of 11.000.000 when both contra accounts map to the same indicator.
 */
export const groupCashFlowParts = (parts: readonly IClassifiedCashFlowPart[]): ICashFlowGroup[] => {
  const groups = new Map<string, IClassifiedCashFlowPart[]>();
  parts.forEach((part) => {
    const key = groupKeyOf(part);
    groups.set(key, [...(groups.get(key) ?? []), part]);
  });
  const counters = new Map<number, number>();
  return [...groups.values()].map((group) => {
    const cashLineNo = group[0]?.cashLineNo ?? 0;
    const groupNo = (counters.get(cashLineNo) ?? 0) + 1;
    counters.set(cashLineNo, groupNo);
    return toGroup(group, groupNo);
  });
};

/** An indicator the author chose for one group (Bảng 4.2b row 18, QT-79). */
export interface ICashFlowChoice {
  lineNo: number;
  groupNo: number;
  /**
   * `null`: "Không tính". Only an accountant on a posted entry chooses it (route 6.2); the form of
   * a draft chooses an indicator.
   */
  indicatorId: string | null;
}

/**
 * The indicators the author chose stay on the groups that are still there; a choice for a group
 * the lines no longer give is dropped with it.
 */
export const applyCashFlowChoices = (
  groups: readonly ICashFlowGroup[],
  choices: readonly ICashFlowChoice[],
): ICashFlowGroup[] =>
  groups.map((group) => {
    const choice = choices.find(
      ({ lineNo, groupNo }) => lineNo === group.cashLineNo && groupNo === group.groupNo,
    );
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
