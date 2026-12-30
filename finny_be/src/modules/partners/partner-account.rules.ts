import {
  EPartnerRole,
  IPartner,
  IPartnerAppliedSetting,
  IPartnerCompanySettingValues,
  IPartnerOldBalance,
  PARTNER_DEFAULT_PAYABLE_ACCOUNT,
  PARTNER_DEFAULT_RECEIVABLE_ACCOUNT,
} from '@finny/shared';

export type TPartnerAccountCodes = Pick<
  IPartnerCompanySettingValues,
  'receivableAccountCode' | 'payableAccountCode'
>;

/**
 * QT-10 a: the accounts the debts with a partner are kept on at a company, each side by itself:
 * the one the company set, else 131 and 331.
 */
export const toAppliedAccountCodes = (
  saved: TPartnerAccountCodes | null | undefined,
): Pick<IPartnerAppliedSetting, keyof TPartnerAccountCodes> => ({
  receivableAccountCode: saved?.receivableAccountCode ?? PARTNER_DEFAULT_RECEIVABLE_ACCOUNT,
  payableAccountCode: saved?.payableAccountCode ?? PARTNER_DEFAULT_PAYABLE_ACCOUNT,
});

/**
 * QT-10 a: the account a line of the partner starts with. `null` for one that is both a customer
 * and a supplier: whoever writes the line knows which of the two it is about.
 */
export const findDefaultAccountCode = (
  { isCustomer, isSupplier }: Pick<IPartner, 'isCustomer' | 'isSupplier'>,
  saved: TPartnerAccountCodes | null | undefined,
): string | null => {
  if (isCustomer === isSupplier) {
    return null;
  }
  const { receivableAccountCode, payableAccountCode } = toAppliedAccountCodes(saved);
  return isCustomer ? receivableAccountCode : payableAccountCode;
};

/**
 * The accounts a company stops using for a partner once `after` is saved, each with the one it uses
 * from then on: of those that apply (QT-10 a), so 131 typed over an empty box changes nothing.
 */
export const findAccountMoves = (
  before: TPartnerAccountCodes | null,
  after: TPartnerAccountCodes,
): IPartnerOldBalance[] => {
  const [old, next] = [toAppliedAccountCodes(before), toAppliedAccountCodes(after)];
  const moves: IPartnerOldBalance[] = [
    {
      code: EPartnerRole.Customer,
      from: old.receivableAccountCode,
      to: next.receivableAccountCode,
    },
    { code: EPartnerRole.Supplier, from: old.payableAccountCode, to: next.payableAccountCode },
  ];
  return moves.filter(({ from, to }) => from !== to);
};

/**
 * UC 4.7 3d: whether a balance stays on the account left, or on one under it: the code of an account
 * starts with that of the one above it. From 131 to 1311, what is on 1311 is where it should be.
 */
export const isLeftBehind = (
  { from, to }: Pick<IPartnerOldBalance, 'from' | 'to'>,
  openAccountCodes: readonly string[],
): boolean =>
  openAccountCodes.some(
    (code) => code.startsWith(from) && !(to.startsWith(from) && code.startsWith(to)),
  );
