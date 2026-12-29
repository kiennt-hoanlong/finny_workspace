import { Prisma } from '@prisma/client';

/**
 * Every row that may point to an account, except its child accounts and the cash sources, which
 * have rules of their own (QT-02, UC 4.2 xóa 3a). FIN-13's tables are only counted here.
 */
export const ACCOUNT_OTHER_USES = {
  suggestedForExpenseItems: true,
  sampleEntryDebitLines: true,
  sampleEntryCreditLines: true,
  defaultAccounts: true,
  reportLineAccounts: true,
  reportLineContraAccounts: true,
  cashFlowMappings: true,
  misaMappingRules: true,
  oldMisaAccounts: true,
  journalEntryLines: true,
  misaVersionLines: true,
  accountBalances: true,
  accountPartyBalances: true,
  balanceDiscrepancies: true,
  postingSuggestionsAsDebit: true,
  postingSuggestionsAsCredit: true,
} as const satisfies Prisma.AccountCountOutputTypeSelect;

/** 3a: one row anywhere is enough. */
export const isAccountUsedElsewhere = (
  uses: Readonly<Record<keyof typeof ACCOUNT_OTHER_USES, number>>,
): boolean => Object.values(uses).some((count) => count > 0);
