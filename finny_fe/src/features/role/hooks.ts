import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { assignRoles, endUserSessions, previewRoleMatrix, removeRole } from './api';
import { companyRolesOptions, roleKeys, roleMatrixOptions, roleMatrixPageOptions } from './queries';
import { usePasswordMutation } from './use-password-mutation';

import type { ECompanyRole, ISaveRoleMatrixInput } from '@finny/shared';

import type { IAssignRolesVariables, IRemoveRoleVariables } from './types';

export const useCompanyRolesQuery = (userId: string) => useQuery(companyRolesOptions(userId));

export const useRoleMatrixPageQuery = () => useQuery(roleMatrixPageOptions);

export const useRoleMatrixQuery = (role: ECompanyRole) => useQuery(roleMatrixOptions(role));

/** The roles block and the role list are read again after a change of roles. */
const useRefreshRoles = () => {
  const queryClient = useQueryClient();
  return async (): Promise<void> => queryClient.invalidateQueries({ queryKey: roleKeys.all });
};

export const useAssignRoles = (onAssigned: (variables: IAssignRolesVariables) => void) => {
  const refresh = useRefreshRoles();
  return usePasswordMutation({
    mutationFn: assignRoles,
    onSuccess: (_data, variables) => {
      onAssigned(variables);
      void refresh();
    },
  });
};

export const useRemoveRole = (onRemoved: (variables: IRemoveRoleVariables) => void) => {
  const refresh = useRefreshRoles();
  return usePasswordMutation({
    mutationFn: removeRole,
    onSuccess: (_data, variables) => {
      onRemoved(variables);
      void refresh();
    },
  });
};

export const useEndUserSessionsMutation = () => useMutation({ mutationFn: endUserSessions });

export const usePreviewRoleMatrixMutation = () =>
  useMutation({
    mutationFn: async ({ role, input }: { role: ECompanyRole; input: ISaveRoleMatrixInput }) =>
      previewRoleMatrix(role, input),
  });
