import { EPayrollImportAccount, PAYROLL_IMPORT_ACCOUNT_DEFAULTS } from '@finny/shared';

import type { ILookupOption } from '@mindra-ui';

import type { TImportPayrollValues } from './form-schemas';

/**
 * What "Tám ô tài khoản" are filled in with each time the dialog opens (UC 4.16 bước 2), out of the
 * accounts of the company that take entries. A company that divided 3383 has none of that number
 * left to take one: the box is empty, for the accountant to choose the one under it.
 */
export const pickDefaultAccounts = (options: ILookupOption[]): TImportPayrollValues['accounts'] => {
  const pick = (box: EPayrollImportAccount): string | null =>
    options.find(({ code }) => code === PAYROLL_IMPORT_ACCOUNT_DEFAULTS[box])?.value ?? null;

  return {
    [EPayrollImportAccount.Payable]: pick(EPayrollImportAccount.Payable),
    [EPayrollImportAccount.SocialInsurance]: pick(EPayrollImportAccount.SocialInsurance),
    [EPayrollImportAccount.HealthInsurance]: pick(EPayrollImportAccount.HealthInsurance),
    [EPayrollImportAccount.UnemploymentInsurance]: pick(
      EPayrollImportAccount.UnemploymentInsurance,
    ),
    [EPayrollImportAccount.UnionFee]: pick(EPayrollImportAccount.UnionFee),
    [EPayrollImportAccount.IncomeTax]: pick(EPayrollImportAccount.IncomeTax),
    [EPayrollImportAccount.Advance]: pick(EPayrollImportAccount.Advance),
    [EPayrollImportAccount.OtherReceivable]: pick(EPayrollImportAccount.OtherReceivable),
  };
};
