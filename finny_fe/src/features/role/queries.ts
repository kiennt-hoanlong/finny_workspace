import { queryOptions } from '@tanstack/react-query';

import { getCompanyRoles, getRoleMatrix, getRoleMatrixPage } from './api';

import type { ECompanyRole } from '@finny/shared';

export const roleKeys = {
  all: ['roles'] as const,
  companyRoles: (userId: string) => [...roleKeys.all, 'company-roles', userId] as const,
  page: () => [...roleKeys.all, 'page'] as const,
  matrix: (role: ECompanyRole) => [...roleKeys.all, 'matrix', role] as const,
};

export const companyRolesOptions = (userId: string) =>
  queryOptions({
    queryKey: roleKeys.companyRoles(userId),
    queryFn: async () => getCompanyRoles(userId),
  });

export const roleMatrixPageOptions = queryOptions({
  queryKey: roleKeys.page(),
  queryFn: getRoleMatrixPage,
});

export const roleMatrixOptions = (role: ECompanyRole) =>
  queryOptions({ queryKey: roleKeys.matrix(role), queryFn: async () => getRoleMatrix(role) });
