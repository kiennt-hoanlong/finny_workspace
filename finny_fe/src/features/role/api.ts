import {
  apiClient,
  composeConfirmPasswordHeaders,
  composeHistoryQuery,
  emptyResponseSchema,
  recordHistoryPageSchema,
} from '@/lib';

import {
  companyRolesListSchema,
  endedSessionsSchema,
  roleMatrixPageSchema,
  roleMatrixPreviewSchema,
  roleMatrixSavedSchema,
  roleMatrixSchema,
} from './schemas';

import type {
  ECompanyRole,
  ICompanyRoles,
  IRecordHistoryEntry,
  IRoleMatrix,
  IRoleMatrixPage,
  IRoleMatrixPreview,
  IRoleMatrixSaved,
  ISaveRoleMatrixInput,
} from '@finny/shared';

import type { IHistoryPage, IHistoryRange, IPaginatedResponse } from '@/lib';

import type { IAssignRolesVariables, IRemoveRoleVariables, IUpdateRoleVariables } from './types';

const userPath = (id: string): string => `/users/${encodeURIComponent(id)}`;

const companyRolesPath = (userId: string, companyId: string): string =>
  `${userPath(userId)}/company-roles/${encodeURIComponent(companyId)}`;

const rolePath = (role: ECompanyRole): string => `/roles/${encodeURIComponent(role)}`;

/** Sent only when the action asks for one (QT-03b): an empty password is no password. */
const withPassword = (password: string): { headers?: Record<string, string> } =>
  password === '' ? {} : { headers: composeConfirmPasswordHeaders(password) };

export const getCompanyRoles = async (userId: string): Promise<ICompanyRoles[]> =>
  apiClient(`${userPath(userId)}/company-roles`, companyRolesListSchema);

export const assignRoles = async (
  { userId, companyId, ...input }: IAssignRolesVariables,
  password: string,
): Promise<void> =>
  apiClient(companyRolesPath(userId, companyId), emptyResponseSchema, {
    method: 'POST',
    body: JSON.stringify(input),
    ...withPassword(password),
  });

export const removeRole = async (
  { userId, companyId, role, expectedRoles, isDepartmentHeadConfirmed }: IRemoveRoleVariables,
  password: string,
): Promise<void> => {
  const query = new URLSearchParams(expectedRoles.map((held) => ['expectedRoles', held]));
  if (isDepartmentHeadConfirmed) query.set('isDepartmentHeadConfirmed', 'true');
  return apiClient(
    `${companyRolesPath(userId, companyId)}/${encodeURIComponent(role)}?${query.toString()}`,
    emptyResponseSchema,
    { method: 'DELETE', ...withPassword(password) },
  );
};

/** Ends every open session of the user (FIN-01 UC 4.12, K1d). */
export const endUserSessions = async (userId: string): Promise<number> => {
  const { endedCount } = await apiClient(`${userPath(userId)}/sessions/end`, endedSessionsSchema, {
    method: 'POST',
    body: '{}',
  });
  return endedCount;
};

export const getRoleMatrixPage = async (): Promise<IRoleMatrixPage> =>
  apiClient('/roles', roleMatrixPageSchema);

export const getRoleMatrix = async (role: ECompanyRole): Promise<IRoleMatrix> =>
  apiClient(`${rolePath(role)}/matrix`, roleMatrixSchema);

export const previewRoleMatrix = async (
  role: ECompanyRole,
  input: ISaveRoleMatrixInput,
): Promise<IRoleMatrixPreview> =>
  apiClient(`${rolePath(role)}/matrix/preview`, roleMatrixPreviewSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const saveRoleMatrix = async (
  { role, input }: { role: ECompanyRole; input: ISaveRoleMatrixInput },
  password: string,
): Promise<IRoleMatrixSaved> =>
  apiClient(`${rolePath(role)}/matrix`, roleMatrixSavedSchema, {
    method: 'PUT',
    body: JSON.stringify(input),
    headers: composeConfirmPasswordHeaders(password),
  });

/** A new name and description (FIN-01 UC 4.11, role edit flow); saving what is there does nothing. */
export const updateRole = async ({ role, input }: IUpdateRoleVariables): Promise<void> =>
  apiClient(rolePath(role), emptyResponseSchema, { method: 'PATCH', body: JSON.stringify(input) });

/** "Lịch sử thay đổi" of the role (FIN-01 UC 4.11 step 7), newest first. */
export const getRoleHistory = async (
  role: ECompanyRole,
  range: IHistoryRange,
  page: IHistoryPage,
): Promise<IPaginatedResponse<IRecordHistoryEntry>> =>
  apiClient(
    `${rolePath(role)}/history?${composeHistoryQuery(range, page)}`,
    recordHistoryPageSchema,
  );
