import { useEffect } from 'react';

import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';

import { APP_PATHS } from '@/constants';
import { beginWorkingCompanyChange, setWorkingCompanyReader } from '@/lib';

import { switchWorkingCompany } from './api';
import { authKeys, sessionOptions, workingCompaniesOptions } from './queries';

/** Makes every write of this tab carry the working company its session cache holds. */
export const useWorkingCompanyHeader = (): void => {
  const queryClient = useQueryClient();

  useEffect(
    () =>
      setWorkingCompanyReader(
        () => queryClient.getQueryData(sessionOptions.queryKey)?.activeCompany?.id ?? null,
      ),
    [queryClient],
  );
};

export const useWorkingCompaniesQuery = (isEnabled: boolean) =>
  useQuery({ ...workingCompaniesOptions, enabled: isEnabled });

/**
 * Moves the session to another company (FIN-01 UC 4.3). On success the home page opens and every
 * query starts over, so no screen keeps data or permissions of the company left. The home page is
 * committed first (`flushSync`): a page still mounted would have its queries asked again at the
 * new company, and each refused read there logs a rejected access the user never made (NFR 11).
 * A refusal keeps the company; the list is read again, because a role taken away is why (3a).
 * From before the request leaves until it settles, reads that repeat on their own skip their
 * turn: the server may move the session before this tab hears it did.
 */
export const useSwitchCompanyMutation = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: authKeys.switchCompany,
    mutationFn: switchWorkingCompany,
    onMutate: () => ({ endChange: beginWorkingCompanyChange() }),
    onSuccess: async (user) => {
      queryClient.setQueryData(authKeys.session, user);
      await navigate(APP_PATHS.overview, { flushSync: true });
      await Promise.all([
        queryClient.resetQueries({ predicate: ({ queryKey }) => queryKey[0] !== authKeys.all[0] }),
        queryClient.invalidateQueries({ queryKey: authKeys.companies }),
      ]);
    },
    onError: async () => queryClient.invalidateQueries({ queryKey: authKeys.companies }),
    onSettled: (_user, _error, _company, change) => change?.endChange(),
  });
};

/** Why the last change of the working company was refused; `null` once a later one went through. */
export const useCompanySwitchError = (): Error | null => {
  const errors = useMutationState({
    filters: { mutationKey: authKeys.switchCompany },
    select: (mutation) => mutation.state.error,
  });
  return errors.at(-1) ?? null;
};
