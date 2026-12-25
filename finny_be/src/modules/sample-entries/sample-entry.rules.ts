import {
  EApiErrorCode,
  ECatalogStatus,
  ECatalogStatusFilter,
  ESampleEntryOrigin,
  foldSearchText,
  ISampleEntryListQuery,
  SAMPLE_ENTRY_CODE_DIGITS,
  SAMPLE_ENTRY_CODE_PREFIX,
  SAMPLE_ENTRY_LAST_RESERVED_NUMBER,
} from '@finny/shared';

/** A refused change of a sample transaction, with what its message names. */
export interface ISampleEntryConflict {
  code: EApiErrorCode;
  mentions: string[];
}

const conflict = (code: EApiErrorCode, mentions: string[] = []): ISampleEntryConflict => ({
  code,
  mentions,
});

export interface ISaveFacts {
  code: string;
  /** Typed now: a new entry, or a code the edit changes. One the entry has stays (QT-48 a). */
  isCodeNew: boolean;
  name: string;
  lines: readonly {
    lineNo: number;
    debitAccountId: string | null;
    creditAccountId: string | null;
  }[];
  /** Another entry has the code, ignoring case (QT-48 a). */
  isCodeTaken: boolean;
}

const findRepeatedLineNo = (lineNos: readonly number[]): number | null =>
  lineNos.find((lineNo, index) => lineNos.indexOf(lineNo) !== index) ?? null;

const RESERVED_CODE = new RegExp(
  `^${SAMPLE_ENTRY_CODE_PREFIX}(\\d{${SAMPLE_ENTRY_CODE_DIGITS}})$`,
  'i',
);

/** QT-48 a: NV001 to NV103, ignoring case; NV and any other number of digits is free. */
const isReservedCode = (code: string): boolean => {
  const number = Number(RESERVED_CODE.exec(code)?.[1] ?? 0);
  return number >= 1 && number <= SAMPLE_ENTRY_LAST_RESERVED_NUMBER;
};

/** 4.11 bước 4, in the order of the diagram: 4d, 4e, 4a, 4a1, 4b, 4c. */
export const findSaveConflict = ({
  code,
  isCodeNew,
  name,
  lines,
  isCodeTaken,
}: ISaveFacts): ISampleEntryConflict | null => {
  if (name.trim() === '') {
    return conflict(EApiErrorCode.SampleEntryNameRequired);
  }
  const repeated = findRepeatedLineNo(lines.map((line) => line.lineNo));
  if (repeated !== null) {
    return conflict(EApiErrorCode.SampleEntryLineNoTaken, [String(repeated)]);
  }
  if (isCodeTaken) {
    return conflict(EApiErrorCode.SampleEntryCodeTaken, [code]);
  }
  if (isCodeNew && isReservedCode(code)) {
    return conflict(EApiErrorCode.SampleEntryCodeReserved, [code]);
  }
  if (lines.length === 0) {
    return conflict(EApiErrorCode.SampleEntryNoLines);
  }
  if (lines.some((line) => line.debitAccountId === null || line.creditAccountId === null)) {
    return conflict(EApiErrorCode.SampleEntryLineAccountMissing);
  }
  return null;
};

export interface ILineAccountFacts {
  code: string;
  isShared: boolean;
  isActive: boolean;
  /** The entry has it already: an account stopped since stays (QT-02 b). */
  isKept: boolean;
}

/** QT-04: shared accounts only; QT-02 b: an inactive one is not chosen anew. */
export const findLineAccountConflict = (
  accounts: readonly ILineAccountFacts[],
): ISampleEntryConflict | null => {
  const refused = accounts.find(
    (account) => !account.isShared || (!account.isActive && !account.isKept),
  );
  return refused ? conflict(EApiErrorCode.SampleEntryAccountNotAllowed, [refused.code]) : null;
};

/** A voucher type or an expense item the entry points to. */
export interface ICatalogLinkFacts {
  kind: 'voucherType' | 'expenseItem';
  code: string;
  isActive: boolean;
  /** The entry has it already: one stopped since stays (QT-02 b). */
  isKept: boolean;
}

/** QT-02 b: the voucher type and the expense item, when chosen anew, are in use. */
export const findCatalogConflict = (
  rows: readonly ICatalogLinkFacts[],
): ISampleEntryConflict | null => {
  const refused = rows.find((row) => !row.isActive && !row.isKept);
  return refused
    ? conflict(EApiErrorCode.SampleEntryCatalogNotActive, [refused.kind, refused.code])
    : null;
};

/** Issue #59: a seeded or a used entry keeps its code; a new one is refused with QT-93 h. */
export const findCodeLockConflict = (
  entry: { code: string; isSeeded: boolean; isUsed: boolean },
  sentCode: string,
): ISampleEntryConflict | null =>
  sentCode !== entry.code && (entry.isSeeded || entry.isUsed)
    ? conflict(EApiErrorCode.SampleEntryCodeLocked)
    : null;

/** Xóa 2a (QT-48 b), then 2b (QT-02 a: an entry or a cash flow mapping points at it). */
export const findDeleteConflict = ({
  isSeeded,
  isUsed,
}: {
  isSeeded: boolean;
  isUsed: boolean;
}): ISampleEntryConflict | null => {
  if (isSeeded) {
    return conflict(EApiErrorCode.SampleEntrySeeded);
  }
  return isUsed ? conflict(EApiErrorCode.SampleEntryInUse) : null;
};

/** QT-93 e: a command that finds the entry already moved names the status it has. */
export const findStatusConflict = (
  code: string,
  status: ECatalogStatus,
  from: ECatalogStatus,
): ISampleEntryConflict | null =>
  status === from ? null : conflict(EApiErrorCode.SampleEntryStatusChanged, [code, status]);

const SUGGESTED_CODE = new RegExp(`^${SAMPLE_ENTRY_CODE_PREFIX}(\\d+)$`, 'i');

/**
 * 4.11 bước 2: the code after the largest NVxxx, NV104 at least (QT-48 a); a code of another shape is
 * skipped.
 */
export const composeNextSampleEntryCode = (codes: readonly string[]): string => {
  const largest = codes.reduce((max, code) => {
    const digits = SUGGESTED_CODE.exec(code)?.[1];
    return digits === undefined ? max : Math.max(max, Number(digits));
  }, SAMPLE_ENTRY_LAST_RESERVED_NUMBER);
  return `${SAMPLE_ENTRY_CODE_PREFIX}${String(largest + 1).padStart(SAMPLE_ENTRY_CODE_DIGITS, '0')}`;
};

/** What the list filters and searches on. */
export interface ISampleEntryMatchFacts {
  code: string;
  name: string;
  keywords: string | null;
  voucherTypeId: string | null;
  expenseItemId: string | null;
  isSeeded: boolean;
  status: ECatalogStatus;
  /** The debit and credit accounts of every line. */
  accountCodes: readonly string[];
}

const matchesStatus = (status: ECatalogStatus, filter: ECatalogStatusFilter): boolean =>
  filter === ECatalogStatusFilter.All || status === filter;

const matchesOrigin = (isSeeded: boolean, origin: ESampleEntryOrigin | undefined): boolean =>
  origin === undefined || isSeeded === (origin === ESampleEntryOrigin.Seeded);

const matchesSearch = (entry: ISampleEntryMatchFacts, search: string | undefined): boolean => {
  const folded = foldSearchText(search ?? '');
  return (
    folded === '' ||
    [entry.code, entry.name, entry.keywords ?? '', ...entry.accountCodes].some((text) =>
      foldSearchText(text).includes(folded),
    )
  );
};

/** 4.11 bước 1: Đang dùng by default, the other filters Tất cả; search ignores marks. */
export const matchesSampleEntryQuery = (
  entry: ISampleEntryMatchFacts,
  query: ISampleEntryListQuery,
): boolean =>
  matchesStatus(entry.status, query.status ?? ECatalogStatusFilter.Active) &&
  (query.voucherTypeId === undefined || entry.voucherTypeId === query.voucherTypeId) &&
  (query.expenseItemId === undefined || entry.expenseItemId === query.expenseItemId) &&
  matchesOrigin(entry.isSeeded, query.origin) &&
  matchesSearch(entry, query.search);
