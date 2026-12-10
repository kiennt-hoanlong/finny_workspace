/**
 * A bank of the shared catalogue (QT-31), as `GET /banks` lists it, in the order of their short
 * names, "Ngân hàng nước ngoài" last. Finny loads the catalogue; Release 0 has no screen to change
 * it.
 */
export interface IBank {
  id: string;
  /** The code of the VietQR bank list, such as `VCB`. */
  code: string;
  /** The full name, such as "Ngân hàng TMCP Ngoại Thương Việt Nam". */
  name: string;
  /** The name people use, such as "Vietcombank": what a list or a picker shows first. */
  shortName: string;
  /** `null` for the few banks without one. */
  swiftCode: string | null;
}

/**
 * The code of the catalogue row "Ngân hàng nước ngoài" (QT-31 a). An account there names its bank
 * and SWIFT code itself, and only a foreign partner has one (FIN-03 QT-27.1 d). Other modules leave
 * the row out of their pickers.
 */
export const FOREIGN_BANK_CODE = 'FOREIGN';

export const isForeignBank = ({ code }: Pick<IBank, 'code'>): boolean => code === FOREIGN_BANK_CODE;
