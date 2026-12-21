import type { IApprovalSendInput, ICashSourceInput, IChangeCustodianInput } from '@finny/shared';

export interface IUpdateCashSourceVariables {
  id: string;
  input: ICashSourceInput;
}

export interface IChangeCustodianVariables {
  id: string;
  input: IChangeCustodianInput;
}

export interface ICashSourceSendVariables {
  id: string;
  input: IApprovalSendInput;
}

/** What the form holds for the bank's confirmation: a file just picked, or the one saved. */
export type TCashSourceFormFile = File | { id: string; fileName: string };
