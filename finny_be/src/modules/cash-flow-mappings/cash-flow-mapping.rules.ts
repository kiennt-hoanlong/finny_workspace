import {
  CASH_FLOW_MAPPING_REQUIRED_FIELDS,
  EApiErrorCode,
  ECashFlowClassification,
  ECashFlowDirection,
  OPENING_CASH_LINE_CODE,
  TCashFlowMappingRequiredField,
} from '@finny/shared';

/** QT-78: the lines of 111, 112 and 113, and of every account under them, are cash lines. */
const CASH_ACCOUNT_PREFIXES: readonly string[] = ['111', '112', '113'];

export const isCashAccount = (accountCode: string): boolean =>
  CASH_ACCOUNT_PREFIXES.some((prefix) => accountCode.startsWith(prefix));

/** What the mapping reads of a cash line: which way the money goes, and against which account. */
export interface ICashFlowMove {
  direction: ECashFlowDirection;
  contraAccountId: string;
}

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
  part: ICashFlowMove,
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

/** A line of a sample transaction as far as its cash accounts are concerned. */
export interface ISampleLine {
  debitAccount: { id: string; code: string };
  creditAccount: { id: string; code: string };
}

/**
 * The money a sample transaction moves (Bảng 4.11a dòng 7): a debit of a cash account comes in
 * against the credit, a credit goes out against the debit, a move between two of them does both.
 */
export const composeSampleMoves = (lines: readonly ISampleLine[]): ICashFlowMove[] =>
  lines.flatMap(({ debitAccount, creditAccount }) => [
    ...(isCashAccount(debitAccount.code)
      ? [{ direction: ECashFlowDirection.In, contraAccountId: creditAccount.id }]
      : []),
    ...(isCashAccount(creditAccount.code)
      ? [{ direction: ECashFlowDirection.Out, contraAccountId: debitAccount.id }]
      : []),
  ]);

/**
 * 5d (issue #70): a row made for a sample transaction can match one of its cash lines, the same way
 * and against the account of the row or one under it. `chains` holds the accounts of `moves`.
 */
export const hasSampleMove = (
  row: ICashFlowMove,
  moves: readonly ICashFlowMove[],
  chains: ICashFlowMappingTable['chains'],
): boolean =>
  moves.some(
    ({ direction, contraAccountId }) =>
      direction === row.direction &&
      (chains.get(contraAccountId) ?? [contraAccountId]).includes(row.contraAccountId),
  );

/** A refused change of the mapping, with what its message names. */
export interface IMappingConflict {
  code: EApiErrorCode;
  mentions: string[];
}

const conflict = (code: EApiErrorCode, mentions: string[] = []): IMappingConflict => ({
  code,
  mentions,
});

/** What names a row in a message: its direction, its contra account, its sample transaction. */
export const nameMapping = (
  direction: ECashFlowDirection,
  accountCode: string,
  entryCode: string | null,
): string[] => [direction, accountCode, entryCode ?? ''];

/** What 4.19 bước 5 checks; `null` for a field left empty. */
export interface IMappingFacts {
  direction: ECashFlowDirection | null;
  account: {
    code: string;
    /** The company whose own account it is; `null`: shared by the group. */
    companyName: string | null;
    isActive: boolean;
    /** The row has it already: one stopped since stays (issue #69 dòng 23). */
    isKept: boolean;
  } | null;
  entry: { code: string; isActive: boolean; isKept: boolean; isMatching: boolean } | null;
  indicator: { code: string; isTotal: boolean } | null;
  isExcluded: boolean;
  /** Another row has the same direction, account and sample transaction (QT-90 c). */
  isTaken: boolean;
}

const findMappingAccountConflict = (
  account: NonNullable<IMappingFacts['account']>,
): IMappingConflict | null => {
  if (account.companyName !== null) {
    return conflict(EApiErrorCode.CashFlowMappingAccountPrivate, [
      account.code,
      account.companyName,
    ]);
  }
  return account.isActive || account.isKept
    ? null
    : conflict(EApiErrorCode.CashFlowMappingAccountInactive, [account.code]);
};

/** QT-90 b: the detail lines of B03 and line 61, not a total nor line 60 (issue #69 dòng 12). */
export const isMappableLine = ({ code, isTotal }: { code: string; isTotal: boolean }): boolean =>
  !isTotal && code !== OPENING_CASH_LINE_CODE;

const findIndicatorConflict = (
  indicator: NonNullable<IMappingFacts['indicator']>,
): IMappingConflict | null => {
  if (isMappableLine(indicator)) return null;
  return conflict(
    indicator.isTotal
      ? EApiErrorCode.CashFlowMappingLineIsTotal
      : EApiErrorCode.CashFlowMappingLineNotMapped,
    [indicator.code],
  );
};

const findEntryConflict = (
  entry: NonNullable<IMappingFacts['entry']>,
  account: IMappingFacts['account'],
): IMappingConflict | null => {
  if (!entry.isActive && !entry.isKept) {
    return conflict(EApiErrorCode.CashFlowMappingEntryInactive, [entry.code]);
  }
  return entry.isMatching
    ? null
    : conflict(EApiErrorCode.CashFlowMappingEntryMismatch, [entry.code, account?.code ?? '']);
};

/**
 * 4.19 bước 5 in the order of the diagram: 5a, 5b, 5c, 5d, 5e. A step that needs an empty field is
 * passed over, so 5e still gets to name it.
 */
export const findMappingConflict = (facts: IMappingFacts): IMappingConflict | null => {
  const { direction, account, entry, indicator, isExcluded, isTaken } = facts;
  if (isTaken && direction !== null && account) {
    return conflict(
      EApiErrorCode.CashFlowMappingTaken,
      nameMapping(direction, account.code, entry?.code ?? null),
    );
  }
  const refused =
    (account && findMappingAccountConflict(account)) ??
    (indicator && findIndicatorConflict(indicator)) ??
    (entry && findEntryConflict(entry, account));
  if (refused) return refused;
  const isFilled: Record<TCashFlowMappingRequiredField, boolean> = {
    direction: direction !== null,
    contraAccountId: account !== null,
    indicatorId: indicator !== null || isExcluded,
  };
  const missing = CASH_FLOW_MAPPING_REQUIRED_FIELDS.filter((field) => !isFilled[field]);
  return missing.length > 0 ? conflict(EApiErrorCode.CashFlowMappingFieldRequired, missing) : null;
};

interface IMappingKey {
  direction: ECashFlowDirection | null;
  contraAccountId: string | null;
  sampleEntryId: string | null;
}

/** QT-90 e: a preloaded row changes its line of B03 only; anything else is QT-93 h. */
export const isMappingKeyKept = (row: IMappingKey, input: IMappingKey): boolean =>
  row.direction === input.direction &&
  row.contraAccountId === input.contraAccountId &&
  row.sampleEntryId === input.sampleEntryId;

/** 7a (QT-90 e). */
export const findMappingDeleteConflict = ({
  isSeeded,
}: {
  isSeeded: boolean;
}): IMappingConflict | null => (isSeeded ? conflict(EApiErrorCode.CashFlowMappingSeeded) : null);
