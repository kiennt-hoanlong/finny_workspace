import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { assignRoles, endUserSessions, previewRoleMatrix, removeRole, updateRole } from './api';
import {
  companyRolesOptions,
  roleHistoryOptions,
  roleKeys,
  roleMatrixOptions,
  roleMatrixPageOptions,
} from './queries';
import { usePasswordMutation } from './use-password-mutation';

import type { ECompanyRole, ISaveRoleMatrixInput, IUpdateRoleInput } from '@finny/shared';

import type { IHistoryRange } from '@/lib';

import type { IAssignRolesVariables, IRemoveRoleVariables } from './types';

export const useCompanyRolesQuery = (userId: string) => useQuery(companyRolesOptions(userId));

export const useRoleMatrixPageQuery = () => useQuery(roleMatrixPageOptions);

export const useRoleMatrixQuery = (role: ECompanyRole) => useQuery(roleMatrixOptions(role));

/** The changes of the role between two days, newest first (UC 4.11 step 7). */
export const useRoleHistoryQuery = (role: ECompanyRole, range: IHistoryRange) =>
  useInfiniteQuery(roleHistoryOptions(role, range));

/** The roles block and the role list are read again after a change of roles. */
const useRefreshRoles = () => {
  const queryClient = useQueryClient();
  return async (): Promise<void> => queryClient.invalidateQueries({ queryKey: roleKeys.all });
};

interface IAssignRolesOptions {
  onAssigned: (variables: IAssignRolesVariables) => void;
  onFailed: (error: unknown) => void;
}

export const useAssignRoles = ({ onAssigned, onFailed }: IAssignRolesOptions) => {
  const refresh = useRefreshRoles();
  return usePasswordMutation({
    mutationFn: assignRoles,
    onError: onFailed,
    onSuccess: async (_data, variables) => {
      // First: the next change of this company goes with the roles held after this one.
      await refresh();
      onAssigned(variables);
    },
  });
};

interface IRemoveRoleOptions {
  onRemoved: (variables: IRemoveRoleVariables) => void;
  onFailed: (error: unknown) => void;
}

export const useRemoveRole = ({ onRemoved, onFailed }: IRemoveRoleOptions) => {
  const refresh = useRefreshRoles();
  return usePasswordMutation({
    mutationFn: removeRole,
    onError: onFailed,
    onSuccess: async (_data, variables) => {
      // First: the next change of this company goes with the roles held after this one.
      await refresh();
      onRemoved(variables);
    },
  });
};

export const useEndUserSessionsMutation = () => useMutation({ mutationFn: endUserSessions });

export const usePreviewRoleMatrixMutation = () =>
  useMutation({
    mutationFn: async ({ role, input }: { role: ECompanyRole; input: ISaveRoleMatrixInput }) =>
      previewRoleMatrix(role, input),
  });

/**
 * Saves the name and the description of a role. The name of a role is on many screens (the user
 * list and its filter, the access review): everything read before is read again (QT-24 d).
 */
export const useUpdateRole = (onSaved: (input: IUpdateRoleInput) => void) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateRole,
    onSuccess: (_data, { input }) => {
      onSaved(input);
      void queryClient.invalidateQueries();
    },
  });
};
