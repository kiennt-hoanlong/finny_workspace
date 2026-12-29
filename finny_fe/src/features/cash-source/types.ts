import type {
  IChangeCustodianInput,
  ISendCashSourceChangeInput,
  IUpdateCashSourceInput,
} from '@finny/shared';

export interface IUpdateCashSourceVariables {
  id: string;
  input: IUpdateCashSourceInput;
}

export interface IChangeCustodianVariables {
  id: string;
  input: IChangeCustodianInput;
}

export interface ICashSourceSendVariables {
  id: string;
  input: ISendCashSourceChangeInput;
}

/** "Xóa" pressed on a source as it was read. */
export interface IDeleteCashSourceVariables {
  id: string;
  expectedUpdatedAt: string;
}

/** What the form holds for the bank's confirmation: a file just picked, or the one saved. */
export type TCashSourceFormFile = File | { id: string; fileName: string };
