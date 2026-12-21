import type { IApprovalSendInput } from '@finny/shared';

/** What the send dialog posts: the reason and the evidence files picked in it. */
export interface IApprovalSendDraft {
  reason: string;
  files: File[];
}

/** The change of the module that waits for the CEO, given the reason and the uploaded files. */
export type TApprovalSend<TData> = (input: IApprovalSendInput) => Promise<TData>;

export interface IRejectApprovalVariables {
  id: string;
  note: string;
}
