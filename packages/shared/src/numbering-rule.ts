import { ENumberingChoiceStatus, ENumberResetCycle } from './numbering';

/** FIN-02 UC 4.17: the numbering screen of the working company. */

/** The filter of the screen (4.17 bước 1); default `ALL`. */
export const ENumberingRowFilter = {
  All: 'ALL',
  Suggested: 'SUGGESTED',
  Custom: 'CUSTOM',
  Locked: 'LOCKED',
} as const;

export type ENumberingRowFilter = (typeof ENumberingRowFilter)[keyof typeof ENumberingRowFilter];

/** One rule of a row, or the suggestion of the type when the company stored none (`id` null). */
export interface INumberingRuleView {
  id: string | null;
  prefix: string;
  pattern: string;
  seqLength: number;
  resetCycle: ENumberResetCycle;
  startNumber: number;
  /** `null` for a suggestion with no row. */
  effectiveFrom: string | null;
  effectiveTo: string | null;
  choiceStatus: ENumberingChoiceStatus;
  /** QT-73 a: it gave a number, a suggestion included. */
  isLocked: boolean;
  /** The first number it gives (Bảng 4.17a dòng 10). */
  sampleNumber: string;
}

/**
 * The rule the row is in now, among rules latest first: the last one started by today, else the
 * one that starts first.
 */
export const pickRuleInForce = <TRule extends { effectiveFrom: string | null }>(
  rules: readonly TRule[],
  today: string,
): TRule | undefined =>
  rules.find(({ effectiveFrom }) => effectiveFrom === null || effectiveFrom <= today) ??
  rules.at(-1);

/** 4.17 bước 1: the filter on the choice of the rule in force, or on any rule locked. */
export const matchesRowFilter = (
  rules: readonly INumberingRuleView[],
  filter: ENumberingRowFilter,
  today: string,
): boolean => {
  if (filter === ENumberingRowFilter.All) {
    return true;
  }
  if (filter === ENumberingRowFilter.Locked) {
    return rules.some(({ isLocked }) => isLocked);
  }
  return pickRuleInForce(rules, today)?.choiceStatus === filter;
};

/** A voucher type of the company, or the journal entry numbers (`voucherType` null), last. */
export interface INumberingRow {
  voucherType: { id: string; code: string; name: string } | null;
  /** Latest effective date first; the first is the one in force now or next (4.17 Đổi từ ngày 4). */
  rules: INumberingRuleView[];
  /**
   * Đổi từ ngày: the last number given in the current cycle of the rule in force, printed by it;
   * `null` when that cycle gave none.
   */
  lastIssuedNumber: string | null;
  /** The sequence number of `lastIssuedNumber`. */
  lastIssued: number | null;
}

export interface INumberingScreen {
  rows: INumberingRow[];
  /**
   * 1a: how many voucher types in use still go by their suggestion with no number given by it yet.
   * Numbers of the entries caught up do not count (QT-73 h).
   */
  suggestedTypeCount: number;
}

/** Thiết lập, and Đổi từ ngày with its new effective date (Bảng 4.17a). */
export interface INumberingRuleInput {
  /** `null`: the journal entry numbers (QT-75). */
  voucherTypeId: string | null;
  prefix: string | null;
  pattern: string;
  seqLength: number;
  resetCycle: ENumberResetCycle;
  startNumber: number;
  /** `YYYY-MM-DD`. */
  effectiveFrom: string;
}
