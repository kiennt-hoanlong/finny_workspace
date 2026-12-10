import { apiClient, composeConfirmPasswordHeaders, emptyResponseSchema } from '@/lib';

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
  IRoleMatrix,
  IRoleMatrixPage,
  IRoleMatrixPreview,
  IRoleMatrixSaved,
  ISaveRoleMatrixInput,
} from '@finny/shared';

import type { IAssignRolesVariables, IRemoveRoleVariables } from './types';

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
  { userId, companyId, roles, isDualRoleConfirmed }: IAssignRolesVariables,
  password: string,
): Promise<void> =>
  apiClient(companyRolesPath(userId, companyId), emptyResponseSchema, {
    method: 'POST',
    body: JSON.stringify({ roles, isDualRoleConfirmed }),
    ...withPassword(password),
  });

export const removeRole = async (
  { userId, companyId, role }: IRemoveRoleVariables,
  password: string,
): Promise<void> =>
  apiClient(
    `${companyRolesPath(userId, companyId)}/${encodeURIComponent(role)}`,
    emptyResponseSchema,
    { method: 'DELETE', ...withPassword(password) },
  );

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
