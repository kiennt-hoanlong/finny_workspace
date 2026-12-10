/** A bank of the shared catalogue, as `GET /banks` lists it, in the order of their names. */
export interface IBank {
  id: string;
  /** The short code people know the bank by, such as `VCB`. */
  code: string;
  /** The name people use, such as "Vietcombank". The full legal name is not kept. */
  name: string;
}
