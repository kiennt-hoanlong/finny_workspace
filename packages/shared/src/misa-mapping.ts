/** FIN-02: the rules of `misa_mapping_rules`. No export reads them any more (QT-89). */

/** QT-29 a: what a mapping rule does with the lines of its account. */
export const EMisaTransferMode = {
  Transfer: 'TRANSFER',
  /** The whole entry is typed into MISA by hand (QT-29 c). */
  NoTransfer: 'NO_TRANSFER',
} as const;

export type EMisaTransferMode = (typeof EMisaTransferMode)[keyof typeof EMisaTransferMode];

/** QT-30 a: whether someone settled the MISA account of a rule. */
export const EMisaChoiceStatus = {
  /** Only a suggestion so far: nothing is exported with it. */
  NotChosen: 'NOT_CHOSEN',
  UsingSuggestion: 'USING_SUGGESTION',
  Custom: 'CUSTOM',
} as const;

export type EMisaChoiceStatus = (typeof EMisaChoiceStatus)[keyof typeof EMisaChoiceStatus];
