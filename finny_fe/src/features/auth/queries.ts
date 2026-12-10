import { queryOptions } from '@tanstack/react-query';

import { getSessionUser, getWorkingCompanies } from './api';

export const authKeys = {
  all: ['auth'] as const,
  session: ['auth', 'session'] as const,
  companies: ['auth', 'companies'] as const,
  switchCompany: ['auth', 'switch-company'] as const,
};

/**
 * Never stale: the session of a tab changes only by what the tab does (login, a change of the
 * working company, a reload). A refetch in the background would move the tab to the company
 * chosen in another tab, and a form opened before that would be saved into the wrong company
 * instead of being refused (FIN-01 UC 4.3, 3b).
 */
export const sessionOptions = queryOptions({
  queryKey: authKeys.session,
  queryFn: getSessionUser,
  staleTime: Infinity,
});

export const workingCompaniesOptions = queryOptions({
  queryKey: authKeys.companies,
  queryFn: getWorkingCompanies,
});
