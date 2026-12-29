import {
  IPartner,
  IPartnerAppliedSetting,
  IPartnerCompanySettingValues,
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
