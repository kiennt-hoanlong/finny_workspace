import type { IReportLineAccountInput, IUpdateReportLineAccountInput } from '@finny/shared';

export interface ICreateReportLineAccountVariables {
  lineId: string;
  input: IReportLineAccountInput;
}

export interface IUpdateReportLineAccountVariables {
  lineId: string;
  id: string;
  input: IUpdateReportLineAccountInput;
}

export interface IDeleteReportLineAccountVariables {
  lineId: string;
  id: string;
  /** The row as it was read: a newer one is not deleted. */
  expectedUpdatedAt: string;
}
