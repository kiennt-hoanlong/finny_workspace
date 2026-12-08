import { queryOptions } from '@tanstack/react-query';

import { getSessionUser } from './api';

export const authKeys = {
  session: ['auth', 'session'] as const,
};

export const sessionOptions = queryOptions({
  queryKey: authKeys.session,
  queryFn: getSessionUser,
});
