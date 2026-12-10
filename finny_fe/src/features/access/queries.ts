import { queryOptions } from '@tanstack/react-query';

import { checkScreenAccess } from './api';

import type { IScreenCheckInput } from '@finny/shared';

export const accessKeys = {
  all: ['access'] as const,
  screenCheck: (input: IScreenCheckInput) => [...accessKeys.all, 'screen-check', input] as const,
};

/**
 * One check, so one rejected line, a visit: kept while the page is open and dropped once it is
 * left. A refusal is the answer expected, so it is never asked again.
 */
export const screenCheckOptions = (input: IScreenCheckInput) =>
  queryOptions({
    queryKey: accessKeys.screenCheck(input),
    queryFn: () => checkScreenAccess(input),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
