import { ECatalogStatus } from './account';

/**
 * FIN-02 currencies (UC 4.13, the currency part): shared by the whole group. There is no exchange
 * rate table: a foreign currency journal line carries its amount in VND and in the currency.
 */

/** QT-52 b: the only base currency. */
export const BASE_CURRENCY_CODE = 'VND';

export const CURRENCY_CODE_LENGTH = 3;
/** QT-52 a: three upper case letters. */
export const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/;

/** Bảng 4.13a row 2. */
export const CURRENCY_NAME_MAX_LENGTH = 100;

/** Bảng 4.13a row 3. */
export const CURRENCY_MAX_DECIMALS = 4;

export interface ICurrency {
  code: string;
  name: string;
  decimals: number;
  isBase: boolean;
  status: ECatalogStatus;
  /** Any row points to it, a draft entry included: the decimals are locked, it is not deleted. */
  isUsed: boolean;
  /** The version an edit or an action on it is made on (`expectedUpdatedAt`). */
  updatedAt: string;
}

export interface ICreateCurrencyInput {
  code: string;
  name: string;
  decimals: number;
  isBase: boolean;
}

export interface IUpdateCurrencyInput {
  name: string;
  decimals: number;
  isBase: boolean;
  /** `updatedAt` as the form read it: a newer one is refused (FIN-01 mục 6 dòng 7). */
  expectedUpdatedAt: string;
}
