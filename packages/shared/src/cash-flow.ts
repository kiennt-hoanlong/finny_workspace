/** FIN-13 QT-78, QT-79: the cash lines of an entry, and the cash flow indicator of each. */

export const ECashFlowDirection = {
  /** A debit of a cash account. */
  In: 'IN',
  Out: 'OUT',
} as const;

export type ECashFlowDirection = (typeof ECashFlowDirection)[keyof typeof ECashFlowDirection];

export const ECashFlowClassification = {
  Classified: 'CLASSIFIED',
  /** "Chưa phân loại": no mapping of FIN-02 fits (FIN-02 QT-92). */
  Unclassified: 'UNCLASSIFIED',
  /** "Không tính", such as money moved between two funds. */
  Excluded: 'EXCLUDED',
} as const;

export type ECashFlowClassification =
  (typeof ECashFlowClassification)[keyof typeof ECashFlowClassification];

/** Who chose the indicator. */
export const ECashFlowIndicatorSource = {
  Auto: 'AUTO',
  /** The module the voucher comes from, from Release 1. */
  Module: 'MODULE',
  Accountant: 'ACCOUNTANT',
} as const;

export type ECashFlowIndicatorSource =
  (typeof ECashFlowIndicatorSource)[keyof typeof ECashFlowIndicatorSource];
