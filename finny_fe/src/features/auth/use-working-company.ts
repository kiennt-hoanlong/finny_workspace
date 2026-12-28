import { useEffect } from 'react';

import {
  notifyManager,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useNavigate } from 'react-router';

import { APP_PATHS } from '@/constants';
import {
  beginWorkingCompanyChange,
  endSessionElsewhere,
  releaseUnsavedChanges,
  setWorkingCompanyMoveReader,
  setWorkingCompanyReader,
} from '@/lib';

import { getSessionUser, switchWorkingCompany } from './api';
import { SESSION_CHECK_TIMEOUT_MS } from './config';
import { getCompanyShortName } from './format';
import { authKeys, sessionOptions, workingCompaniesOptions } from './queries';

/**
 * Makes every write of this tab carry the working company its session cache holds. When one is
 * refused because another tab moved the session, reads where it went (3b). The cache keeps the
 * company of this tab, which its forms were opened at.
 */
export const useWorkingCompanyHeader = (): void => {
  const queryClient = useQueryClient();

  useEffect(
    () =>
      setWorkingCompanyReader(
        () => queryClient.getQueryData(sessionOptions.queryKey)?.activeCompany?.id ?? null,
      ),
    [queryClient],
  );

  useEffect(
    () =>
      setWorkingCompanyMoveReader(async () => {
        // Rejects once someone else has logged in, which covers the tab: there is no move to name.
        const session = await getSessionUser(SESSION_CHECK_TIMEOUT_MS).catch(() => null);
        const moved = session?.activeCompany;
        const own = queryClient.getQueryData(sessionOptions.queryKey)?.activeCompany;
        if (!moved || !own || moved.id === own.id) return null;
        return { movedCompany: getCompanyShortName(moved), tabCompany: getCompanyShortName(own) };
      }),
    [queryClient],
  );
};

/** Resolves once what was written to the query cache is drawn, as the cache tells the page later. */
const waitForCacheDrawn = async (): Promise<void> =>
  new Promise((resolve) => {
    notifyManager.schedule(resolve);
  });

export const useWorkingCompaniesQuery = (isEnabled: boolean) =>
  useQuery({ ...workingCompaniesOptions, enabled: isEnabled });

/**
 * Moves the session to another company (FIN-01 UC 4.3). On success the home page opens and every
 * query starts over, so no screen keeps data or permissions of the company left. The home page is
 * committed first (`flushSync`): a page still mounted would have its queries asked again at the
 * new company, and each refused read there logs a rejected access the user never made (NFR 11).
 * A page that stays on screen, the home page or any page once the session is back, first hears what
 * the user may see now, and only then asks again.
 * A refusal keeps the company; the list is read again, because a role taken away is why (3a).
 * The company this tab works in already is chosen again after another tab moved the session: the
 * session comes back, and the page stays with what was typed (3b). Only what it read is asked for
 * again, as it may have been read at the other company.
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
      const tabCompany = queryClient.getQueryData(sessionOptions.queryKey)?.activeCompany;
      queryClient.setQueryData(authKeys.session, user);
      endSessionElsewhere();
      if (user.activeCompany?.id === tabCompany?.id) {
        await waitForCacheDrawn();
        await queryClient.invalidateQueries({
          predicate: ({ queryKey }) => queryKey[0] !== authKeys.all[0],
        });
        return;
      }
      // Asked before the request left (2a): the page left does not ask again.
      releaseUnsavedChanges();
      await navigate(APP_PATHS.overview, { flushSync: true });
      await waitForCacheDrawn();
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
