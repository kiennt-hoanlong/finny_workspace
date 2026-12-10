import type { IPartnerBankAccount } from '@finny/shared';

/** How a row, a menu and a question name an account: "Vietcombank · 0011004567890". */
export const formatBankAccount = (account: IPartnerBankAccount): string =>
  `${account.bank.shortName} · ${account.accountNo}`;
