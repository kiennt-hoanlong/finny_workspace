/** What every action on an import takes: the import, and the version of it on screen. */
export interface IPayrollImportRef {
  id: string;
  version: number;
}

export interface ICancelPayrollImportVariables extends IPayrollImportRef {
  reason: string;
}

/** What the "Nhập bảng lương" dialog holds. */
export interface IPayrollImportUpload {
  /** `YYYY-MM`. */
  salaryMonth: string;
  file: File;
}

export interface ICreatePayrollImportVariables extends IPayrollImportUpload {
  /** The same one each time the same month and file are sent, so that they make one import. */
  idempotencyKey: string;
}
