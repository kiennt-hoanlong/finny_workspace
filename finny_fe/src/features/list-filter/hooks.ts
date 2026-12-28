import { useQueryClient } from '@tanstack/react-query';

import { isReadLost } from '@/lib';

import type { QueryKey } from '@tanstack/react-query';

/**
 * Reads the filters under `queryKey` again if the connection was lost for them too: to call where a
 * list is read again, as its sentence then stands for both (`FiltersFailure`).
 */
export const useRereadLostFilters = (queryKey: QueryKey): (() => void) => {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.refetchQueries({
      queryKey,
      type: 'active',
      predicate: ({ state }) => isReadLost(state),
    });
  };
};
