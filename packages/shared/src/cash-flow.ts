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

/** What tells a cash line from the others of its line of the entry. */
export interface ICashLinePlace {
  groupNo: number;
  /** The accounts of its other side, such as "331, 3411" (QT-16). */
  contraAccountText: string;
}

/**
 * The cash line an indicator was chosen for, among those the same line of the entry has now. The
 * choice stays with its accounts (QT-78 g), whatever number their cash line has come to: the lines
 * may have changed since the form was shown it. `undefined` once none is against them.
 */
export const findChosenCashLine = <TCashLine extends ICashLinePlace>(
  cashLines: readonly TCashLine[],
  { groupNo, contraAccountText }: ICashLinePlace,
): TCashLine | undefined => {
  const against = cashLines.filter((cashLine) => cashLine.contraAccountText === contraAccountText);
  const sameNumber = against.find((cashLine) => cashLine.groupNo === groupNo);
  // Two of them differ only by "Nội bộ": without the number nothing says which.
  return sameNumber ?? (against.length === 1 ? against[0] : undefined);
};
