import type {
  IVoucherAttachmentRuleCreateInput,
  IVoucherAttachmentRuleInput,
  IVoucherTypeInput,
} from '@finny/shared';

export interface IUpdateVoucherTypeVariables {
  id: string;
  input: IVoucherTypeInput;
}

export interface ICreateAttachmentRuleVariables {
  typeId: string;
  input: IVoucherAttachmentRuleCreateInput;
}

export interface IUpdateAttachmentRuleVariables {
  typeId: string;
  ruleId: string;
  input: IVoucherAttachmentRuleInput;
}

export interface IDeleteAttachmentRuleVariables {
  typeId: string;
  ruleId: string;
}

/** 3b: how many companies the caller may not view lack a regulation, and those it may. */
export interface IMissingRegulation {
  otherCount: number;
  companyNames: string[];
}

/** The choice of the 3b dialog: both save; "Khai báo quy chế" then opens UC 4.7. */
export type TRegulationChoice = 'saveAnyway' | 'declare';
