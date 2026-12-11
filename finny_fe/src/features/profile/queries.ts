import { queryOptions } from '@tanstack/react-query';

import { getMyProfile } from './api';

export const profileKeys = {
  all: ['profile'] as const,
  me: () => [...profileKeys.all, 'me'] as const,
};

export const myProfileOptions = queryOptions({
  queryKey: profileKeys.me(),
  queryFn: getMyProfile,
});
