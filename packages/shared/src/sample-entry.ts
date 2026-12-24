import { ECatalogStatus } from './account';
import type { ICashFlowTarget } from './cash-flow-mapping';
import { CASH_SOURCE_CODE_PATTERN } from './cash-source';

/**
 * FIN-02 sample transactions (UC 4.11): shared by the group, each with one or more debit and credit
 * pairs. Values match the Prisma enum `EntryAmountMethod`.
 */

/** Bảng 4.11b dòng 4. A line with none is typed by hand ("Tự nhập"). */
export const EEntryAmountMethod = {
  GoodsAmount: 'GOODS_AMOUNT',
  VatAmount: 'VAT_AMOUNT',
  TotalPayment: 'TOTAL_PAYMENT',
  Principal: 'PRINCIPAL',
  Gain: 'GAIN',
  Loss: 'LOSS',
  Manual: 'MANUAL',
} as const;

export type EEntryAmountMethod = (typeof EEntryAmountMethod)[keyof typeof EEntryAmountMethod];

/** The status filter of a catalogue list: one status, or both. */
export const ECatalogStatusFilter = {
  Active: ECatalogStatus.Active,
  Inactive: ECatalogStatus.Inactive,
  All: 'ALL',
} as const;

export type ECatalogStatusFilter = (typeof ECatalogStatusFilter)[keyof typeof ECatalogStatusFilter];

/** 4.11 bước 1: loaded by Finny ("Nạp sẵn") or added by a user ("Tự thêm"). */
export const ESampleEntryOrigin = {
  Seeded: 'SEEDED',
  Custom: 'CUSTOM',
} as const;

export type ESampleEntryOrigin = (typeof ESampleEntryOrigin)[keyof typeof ESampleEntryOrigin];

/** Bảng 4.11a. Description and keywords have no length in the spec; the limit bounds a request. */
export const SAMPLE_ENTRY_CODE_MAX_LENGTH = 30;
export const SAMPLE_ENTRY_NAME_MAX_LENGTH = 255;
export const SAMPLE_ENTRY_TEXT_MAX_LENGTH = 1000;
/** FIN-02 mục 2.3 dòng 15: letters without marks, digits, `-`, `_`, `.`. */
export const SAMPLE_ENTRY_CODE_PATTERN = CASH_SOURCE_CODE_PATTERN;
/** No sample in the seed has more than three lines; the limit bounds a request. */
export const SAMPLE_ENTRY_MAX_LINES = 100;
/**
 * The largest JSON body a write of `/sample-entries` takes: `SAMPLE_ENTRY_MAX_LINES` lines and the
 * texts of the entry, all at their longest in Vietnamese (3 bytes a letter), come to about 330 KB.
 */
export const SAMPLE_ENTRY_MAX_BODY_BYTES = 512 * 1024;
export const SAMPLE_ENTRY_CODE_PREFIX = 'NV';
/** NV001: the digits of a code Finny suggests (4.11 bước 2). */
export const SAMPLE_ENTRY_CODE_DIGITS = 3;
/** QT-48 a: NV001 to NV103 are kept for the entries Finny loads; a user's own start at NV104. */
export const SAMPLE_ENTRY_LAST_RESERVED_NUMBER = 103;

export interface ISampleEntryListQuery {
  /** Code, name, keywords or a debit or credit account number, ignoring marks and case. */
  search?: string;
  voucherTypeId?: string;
  expenseItemId?: string;
  origin?: ESampleEntryOrigin;
  status?: ECatalogStatusFilter;
}

/** An account of a line, or a catalogue row the entry points at. */
export interface ISampleEntryRef {
  id: string;
  code: string;
  name: string;
}

/** Bảng 4.11b. */
export interface ISampleEntryLine {
  lineNo: number;
  debitAccount: ISampleEntryRef;
  creditAccount: ISampleEntryRef;
  /** `null`: typed by hand. */
  amountMethod: EEntryAmountMethod | null;
  description: string | null;
}

/** A row of the list (4.11 bước 1) with its lines, so the search on accounts is shown. */
export interface ISampleEntry {
  id: string;
  code: string;
  name: string;
  voucherType: ISampleEntryRef | null;
  expenseItem: ISampleEntryRef | null;
  description: string | null;
  keywords: string | null;
  isSeeded: boolean;
  /** An entry of FIN-13 or a cash flow mapping points to it: "Xóa" is refused with 2b. */
  isUsed: boolean;
  status: ECatalogStatus;
  lines: ISampleEntryLine[];
  /**
   * Bảng 4.11a dòng 7: where the mapping of UC 4.19 sends its cash lines, each target once. Empty:
   * no line on a cash account, so the field is not shown.
   */
  cashFlowTargets: ICashFlowTarget[];
  updatedAt: string;
}

export interface ISampleEntryLineInput {
  lineNo: number;
  /** `null` while the user has not chosen it: refused with 4c. */
  debitAccountId: string | null;
  creditAccountId: string | null;
  amountMethod: EEntryAmountMethod | null;
  description: string | null;
}

/** "Thêm nghiệp vụ mẫu" (Bảng 4.11a, 4.11b). */
export interface ISampleEntryInput {
  code: string;
  /** Empty: refused with 4d. */
  name: string;
  voucherTypeId: string | null;
  expenseItemId: string | null;
  description: string | null;
  keywords: string | null;
  lines: ISampleEntryLineInput[];
}

/** "Sửa" (4.11 bước 5): another save since the form read it refuses this one (mục 2.3 dòng 6). */
export interface IUpdateSampleEntryInput extends ISampleEntryInput {
  expectedUpdatedAt: string;
}

/** The targets of the lines being typed, before the entry is saved (issue #71). */
export interface ISampleEntryCashFlowPreviewInput {
  /** The entry being edited, so that the rows made for it count; `null` for a new one. */
  sampleEntryId: string | null;
  lines: Pick<ISampleEntryLineInput, 'debitAccountId' | 'creditAccountId'>[];
}

export interface ISampleEntryNextCode {
  code: string;
}
