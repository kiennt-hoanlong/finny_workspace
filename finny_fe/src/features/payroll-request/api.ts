import { uploadFile } from '@/features/stored-file';
import {
  apiClient,
  apiFileClient,
  composeConfirmPasswordHeaders,
  emptyResponseSchema,
  OWN_UPLOAD_HEADER,
  PROFILE_ENDPOINTS,
} from '@/lib';

import { toPayrollRequestQuery } from './payroll-request-filter';
import { payrollRequestRowsSchema, submittedPayrollRequestSchema } from './schemas';

import type {
  IPayrollRequestFilter,
  IPayrollRequestRow,
  ISubmitPayrollRequestInput,
  ISubmittedPayrollRequest,
  IUploadedStoredFile,
} from '@finny/shared';

const REQUESTS = PROFILE_ENDPOINTS.payrollRequests;
const asJson = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) });

/**
 * Đ2h: keeps the bank document until the request that names it is sent. The record is the caller's
 * own, so the upload does not depend on a working company.
 */
export const uploadPayrollDocument = async (file: File): Promise<IUploadedStoredFile> =>
  uploadFile(PROFILE_ENDPOINTS.payrollDocuments, file, { [OWN_UPLOAD_HEADER]: '1' });

/**
 * Every refusal and warning of sending (Đ2a to Đ2h), nothing written: the password is asked for
 * once, after this passes (sending, step 2).
 */
export const checkPayrollRequest = async (input: ISubmitPayrollRequestInput): Promise<void> =>
  apiClient(`${REQUESTS}/checks`, emptyResponseSchema, asJson(input));

export const submitPayrollRequest = async ({
  input,
  password,
}: {
  input: ISubmitPayrollRequestInput;
  password: string;
}): Promise<ISubmittedPayrollRequest> =>
  apiClient(REQUESTS, submittedPayrollRequestSchema, {
    ...asJson(input),
    headers: composeConfirmPasswordHeaders(password),
  });

/** Sending 5: the requests of one of the user's own records the filter keeps, newest first. */
export const getMyPayrollRequests = async (
  employeeId: string,
  filter: IPayrollRequestFilter,
  signal?: AbortSignal,
): Promise<IPayrollRequestRow[]> => {
  const query = new URLSearchParams({ employeeId, ...toPayrollRequestQuery(filter) });
  return apiClient(`${REQUESTS}?${query.toString()}`, payrollRequestRowsSchema, { signal });
};

export const withdrawMyPayrollRequest = async (id: string): Promise<void> =>
  apiClient(`${REQUESTS}/${encodeURIComponent(id)}/withdraw`, emptyResponseSchema, asJson({}));

/** "Mở" (QT-44.2 g): the bank document of a request; each opening is logged by the backend. */
export const getPayrollDocument = async (requestId: string): Promise<Blob> =>
  apiFileClient(`/payroll-requests/${encodeURIComponent(requestId)}/document`);
