import { EApiErrorCode } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib';

import { endMySession, updateMyProfile } from './api';
import { myProfileOptions, profileKeys } from './queries';

export const useMyProfileQuery = () => useQuery(myProfileOptions);

/**
 * Saves the phone and the default company. A refused default company means the list the form
 * offered is out of date (a role was taken away, a company went inactive): it is read again.
 */
export const useUpdateMyProfileMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateMyProfile,
    onSuccess: (profile) => {
      queryClient.setQueryData(profileKeys.me(), profile);
    },
    onError: async (error) => {
      if (!hasErrorCode(error, EApiErrorCode.DefaultCompanyNotAllowed)) return;
      await queryClient.invalidateQueries({ queryKey: profileKeys.me() });
    },
  });
};

/** Ends another session of the user. The list is read again, also when that session was gone. */
export const useEndMySessionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: endMySession,
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: profileKeys.me() }),
    onError: async (error) => {
      if (!hasErrorCode(error, EApiErrorCode.SessionNotFound)) return;
      await queryClient.invalidateQueries({ queryKey: profileKeys.me() });
    },
  });
};
