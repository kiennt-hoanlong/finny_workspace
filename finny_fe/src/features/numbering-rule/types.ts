import type { INumberingRow, INumberingRuleInput, INumberingRuleView } from '@finny/shared';

/** What a press on a row opens (4.17 Thiết lập, Đổi từ ngày, Xóa). */
export type TNumberingDialog =
  | { kind: 'setup' | 'changeFromDate'; row: INumberingRow }
  | { kind: 'delete'; row: INumberingRow; rule: INumberingRuleView };

export type TNumberingRowAction = TNumberingDialog['kind'];

/** How the dialog of a rule works: a first setup or a change from a date. */
export type TNumberingRuleMode = 'setup' | 'changeFromDate';

/** The fields a refusal is told under. */
export type TNumberingField =
  'prefix' | 'pattern' | 'seqLength' | 'startNumber' | 'effectiveFrom' | 'latestNumber';

export type TNumberingWrite = (input: INumberingRuleInput) => Promise<INumberingRow>;

/** A write done: what the corner tells and which row stays selected (QT-93 a to c). */
export interface INumberingDone {
  kind: TNumberingRowAction;
  row: INumberingRow;
  /** The row as the backend left it. */
  saved: INumberingRow;
  /** Thiết lập, Đổi từ ngày: what was sent. */
  input: INumberingRuleInput | null;
  /** Xóa: the rule removed. */
  rule: INumberingRuleView | null;
}
