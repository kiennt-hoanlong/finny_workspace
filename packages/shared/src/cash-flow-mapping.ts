import type { ECashFlowClassification, ECashFlowDirection } from './cash-flow';
import type { ICodedRef } from './partner';

/**
 * FIN-02 mapping of cash lines to B03 (UC 4.19, QT-90): which line of B03 a cash line goes to, by
 * its direction, its contra account and, where one is set, its sample transaction.
 */

/** Where the mapping sends a cash line: a line of B03, "Không tính" or "Chưa phân loại". */
export interface ICashFlowTarget {
  classification: ECashFlowClassification;
  /** Set exactly when `classification` is `CLASSIFIED`. */
  indicator: ICodedRef | null;
}

/** A row of the table (4.19 bước 1). */
export interface ICashFlowMapping {
  id: string;
  direction: ECashFlowDirection;
  contraAccount: ICodedRef;
  sampleEntry: ICodedRef | null;
  /** `null`: "Không tính". */
  indicator: ICodedRef | null;
  isSeeded: boolean;
  /** Who saved it last; `null` for a preloaded row nobody has changed. */
  updatedByName: string | null;
  updatedAt: string;
}

export interface ICashFlowMappingListQuery {
  direction?: ECashFlowDirection;
  /** The code of a line of B03, or `EXCLUDED` for "Không tính". */
  indicator?: string;
  /** Part of the number of a contra account. */
  search?: string;
}

/** What the selects of the form and of "Thử tra" offer, the accounts apart (4.19 quy tắc hiển thị). */
export interface ICashFlowMappingChoices {
  /** The 20 detail lines of B03 and line 61 (QT-90 b). */
  indicators: ICodedRef[];
  /** Sample transactions in use with a line on a cash account. */
  sampleEntries: ICodedRef[];
}

/** "Thử tra" (4.19 bước 3): reads the table, saves nothing. */
export interface ICashFlowLookupQuery {
  direction: ECashFlowDirection;
  accountId: string;
  sampleEntryId?: string;
}

export interface ICashFlowLookup extends ICashFlowTarget {
  /** The row that matched; `null` when none does. */
  mapping: ICashFlowMapping | null;
}

/** "Thêm dòng" (Bảng 4.19a). An empty required field is refused with 5e. */
export interface ICashFlowMappingInput {
  direction: ECashFlowDirection | null;
  contraAccountId: string | null;
  sampleEntryId: string | null;
  /** A line of B03; `null` with `isExcluded` is "Không tính", without it nothing is chosen yet. */
  indicatorId: string | null;
  isExcluded: boolean;
}

/** "Sửa": whoever saved first keeps the row, a save of an older reading is refused. */
export interface IUpdateCashFlowMappingInput extends ICashFlowMappingInput {
  expectedUpdatedAt: string;
}

/** The required fields of Bảng 4.19a in the order 5e names them. */
export const CASH_FLOW_MAPPING_REQUIRED_FIELDS = [
  'direction',
  'contraAccountId',
  'indicatorId',
] as const;

export type TCashFlowMappingRequiredField = (typeof CASH_FLOW_MAPPING_REQUIRED_FIELDS)[number];
