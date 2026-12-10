/**
 * A bank of the shared catalogue (QT-31), as `GET /banks` lists it, in the order of their short
 * names. Finny loads the catalogue; Release 0 has no screen to change it.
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
