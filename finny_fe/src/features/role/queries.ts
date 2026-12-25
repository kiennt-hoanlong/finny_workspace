import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { HISTORY_PAGES } from '@/features/record-history';

import { getCompanyRoles, getRoleHistory, getRoleMatrix, getRoleMatrixPage } from './api';

import type { ECompanyRole } from '@finny/shared';

import type { IHistoryRange } from '@/lib';

export const roleKeys = {
  all: ['roles'] as const,
  companyRoles: (userId: string) => [...roleKeys.all, 'company-roles', userId] as const,
  page: () => [...roleKeys.all, 'page'] as const,
  matrix: (role: ECompanyRole) => [...roleKeys.all, 'matrix', role] as const,
  history: (role: ECompanyRole, range: IHistoryRange) =>
    [...roleKeys.all, 'history', role, range] as const,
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

export const roleHistoryOptions = (role: ECompanyRole, range: IHistoryRange) =>
  infiniteQueryOptions({
    queryKey: roleKeys.history(role, range),
    queryFn: async ({ pageParam }) => getRoleHistory(role, range, pageParam),
    ...HISTORY_PAGES,
  });
