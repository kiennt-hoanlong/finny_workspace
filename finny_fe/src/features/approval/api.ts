import { uploadFile } from '@/features/stored-file';
import { apiClient, composeConfirmPasswordHeaders } from '@/lib';

import { approvalListSchema, approvalRequestSchema } from './schemas';

import type { IApprovalRequest, IUploadedStoredFile } from '@finny/shared';

import type { IRejectApprovalVariables } from './types';

const APPROVALS = '/approvals';

const approvalPath = (id: string): string => `${APPROVALS}/${encodeURIComponent(id)}`;

/** FIN-21 4.9 bước 2: one evidence file of the send dialog, kept until the request is sent. */
export const uploadApprovalEvidence = async (file: File): Promise<IUploadedStoredFile> =>
  uploadFile(`${APPROVALS}/attachments/upload`, file);

/** Across companies, the requests the viewer decides or sent, waiting ones first (bước 4). */
export const getApprovals = async (signal?: AbortSignal): Promise<IApprovalRequest[]> =>
  apiClient(APPROVALS, approvalListSchema, { signal });

/** Bước 6: asks for the CEO's password again (FIN-02 mục 2.3 dòng 13). */
export const approveApproval = async (id: string, password: string): Promise<IApprovalRequest> =>
  apiClient(`${approvalPath(id)}/approve`, approvalRequestSchema, {
    method: 'POST',
    headers: composeConfirmPasswordHeaders(password),
  });

export const rejectApproval = async ({
  id,
  note,
}: IRejectApprovalVariables): Promise<IApprovalRequest> =>
  apiClient(`${approvalPath(id)}/reject`, approvalRequestSchema, {
    method: 'POST',
    body: JSON.stringify({ note }),
  });

export const withdrawApproval = async (id: string): Promise<IApprovalRequest> =>
  apiClient(`${approvalPath(id)}/withdraw`, approvalRequestSchema, { method: 'POST' });
