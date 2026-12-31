import { EApiErrorCode } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { employeeKeys, payrollRequestKeys } from '@/features/employee';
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
      // The record pages of "Nhân viên" show the phone number of the account.
      void queryClient.invalidateQueries({ queryKey: employeeKeys.all });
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

/**
 * A payroll account request of the user was sent or withdrawn: the page reads the record again,
 * and so do the record page of "Nhân viên" and the lists of whoever confirms, should this browser
 * hold them.
 */
export const useRefreshOwnRecords = () => {
  const queryClient = useQueryClient();
  return (): void => {
    void queryClient.invalidateQueries({ queryKey: profileKeys.me() });
    void queryClient.invalidateQueries({ queryKey: employeeKeys.all });
    void queryClient.invalidateQueries({ queryKey: payrollRequestKeys.all });
  };
};
