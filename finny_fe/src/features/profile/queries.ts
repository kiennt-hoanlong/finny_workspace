import { queryOptions } from '@tanstack/react-query';

import { getMyProfile } from './api';

export const profileKeys = {
  all: ['profile'] as const,
  me: () => [...profileKeys.all, 'me'] as const,
};

/**
 * Read again each time the page shows, Back and Forward included: a payroll account request of the
 * user is decided by someone else, and the buttons of the page follow its state.
 */
export const myProfileOptions = queryOptions({
  queryKey: profileKeys.me(),
  queryFn: getMyProfile,
  staleTime: 0,
});
