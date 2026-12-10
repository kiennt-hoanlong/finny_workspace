import type { ICreatePartnerBankAccountInput, IUpdatePartnerBankAccountInput } from '@finny/shared';

/** What an update mutation takes: the record to change and the fields that change. */
export interface IUpdateVariables<TInput> {
  id: string;
  input: TInput;
}

/** One bank account of a partner: both ids are in its path. */
export interface IPartnerBankAccountRef {
  partnerId: string;
  accountId: string;
}

export interface ICreatePartnerBankAccountVariables {
  partnerId: string;
  input: ICreatePartnerBankAccountInput;
}

export interface IUpdatePartnerBankAccountVariables extends IPartnerBankAccountRef {
  input: IUpdatePartnerBankAccountInput;
}
