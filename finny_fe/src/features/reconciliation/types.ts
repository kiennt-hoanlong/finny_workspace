import type { IReconciliationRunDetailQuery, IResolveDiscrepancyInput } from '@finny/shared';

/** The run to read, with which of its lines and which page of them. */
export interface IReconciliationRunQuery extends IReconciliationRunDetailQuery {
  id: string;
}

export interface IReconciliationRunWatch {
  /**
   * Milliseconds between two reads while the run is `RUNNING`. Left out, the run is read once. A run
   * that is done or failed is never read again on a timer.
   */
  refetchInterval?: number;
}

export interface IResolveDiscrepancyVariables {
  /** Any open line of the group: `discrepancyId` of a row of "Dòng chưa xử lý", or `id` of a line. */
  discrepancyId: string;
  input: IResolveDiscrepancyInput;
}

/** An evidence file, named by the line it was attached to. */
export interface IDiscrepancyAttachmentRef {
  discrepancyId: string;
  attachmentId: string;
}
