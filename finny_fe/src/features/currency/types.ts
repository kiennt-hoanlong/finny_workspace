import type { IUpdateCurrencyInput } from '@finny/shared';

export interface IUpdateCurrencyVariables {
  code: string;
  input: IUpdateCurrencyInput;
}

/** "Ngừng dùng", "Dùng lại" or "Xóa" pressed on a currency as it was read. */
export interface ICurrencyActionVariables {
  code: string;
  expectedUpdatedAt: string;
}
