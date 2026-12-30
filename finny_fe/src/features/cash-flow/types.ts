import type {
  IBulkAssignCashFlowInput,
  ICashFlowLineListMeta,
  ICashFlowLineView,
  ISplitCashFlowLineInput,
  IUpdateCashFlowLineInput,
} from '@finny/shared';

/** One page of "Dòng tiền", with what each of its periods still has to classify. */
export interface ICashFlowLinePage {
  items: ICashFlowLineView[];
  meta: ICashFlowLineListMeta;
}

/** "Sửa chỉ tiêu" of one cash line. */
export interface IUpdateCashFlowLineVariables {
  id: string;
  input: IUpdateCashFlowLineInput;
}

/** "Tách dòng": the line pressed on, and the parts that replace its group. */
export interface ISplitCashFlowLineVariables {
  id: string;
  input: ISplitCashFlowLineInput;
}

/** "Gán chỉ tiêu" for the rows ticked. */
export type TBulkAssignCashFlowVariables = IBulkAssignCashFlowInput;

/** `CASH_FLOW_SPLIT_MISMATCH`: what the parts add up to, against what they must. */
export interface ICashFlowSplitMismatch {
  partsTotal: number;
  lineAmount: number;
}
