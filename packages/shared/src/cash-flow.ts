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

/** The cash line against the very accounts of a choice, whatever number it has come to. */
const findSameCashLine = <TCashLine extends ICashLinePlace>(
  cashLines: readonly TCashLine[],
  { groupNo, contraAccountText }: ICashLinePlace,
): TCashLine | undefined => {
  const against = cashLines.filter((cashLine) => cashLine.contraAccountText === contraAccountText);
  const sameNumber = against.find((cashLine) => cashLine.groupNo === groupNo);
  // Two of them differ only by "Nội bộ": without the number nothing says which.
  return sameNumber ?? (against.length === 1 ? against[0] : undefined);
};

const readAccountCodes = ({ contraAccountText }: ICashLinePlace): string[] =>
  contraAccountText.split(', ');

/** The one cash line all the accounts of a choice have come to, with others beside them. */
const findWiderCashLine = <TCashLine extends ICashLinePlace>(
  cashLines: readonly TCashLine[],
  choice: ICashLinePlace,
): TCashLine | undefined => {
  const codes = readAccountCodes(choice);
  const wider = cashLines.filter((cashLine) => {
    const held = readAccountCodes(cashLine);
    return codes.every((code) => held.includes(code));
  });
  return wider.length === 1 ? wider[0] : undefined;
};

/**
 * The indicators chosen for the cash lines of one line of a draft, each on the cash line it is for
 * now: the lines may have changed since the form was shown them. As on an entry in the books, a
 * choice stays while one cash line has all its accounts (QT-78 g), those joined by new ones under
 * the same indicator too. Left out: a choice no cash line answers to any more, and one whose cash
 * line has another choice by now.
 */
export const matchCashFlowChoices = <
  TCashLine extends ICashLinePlace,
  TChoice extends ICashLinePlace,
>(
  cashLines: readonly TCashLine[],
  choices: readonly TChoice[],
): Map<TCashLine, TChoice> => {
  const matched = new Map<TCashLine, TChoice>();
  [findSameCashLine, findWiderCashLine].forEach((find) => {
    const placed = new Set(matched.values());
    choices.forEach((choice) => {
      const cashLine = placed.has(choice) ? undefined : find(cashLines, choice);
      if (cashLine !== undefined && !matched.has(cashLine)) matched.set(cashLine, choice);
    });
  });
  return matched;
};
