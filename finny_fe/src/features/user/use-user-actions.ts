import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { usePasswordConfirmation, useSessionQuery } from '@/features/auth';
import { hasErrorCode } from '@/lib';

import {
  emergencyLockUser,
  lockUser,
  reissueTemporaryPassword,
  removeTemporaryLock,
  unlockUser,
} from './api';
import {
  composeLockBlockerNotices,
  composeLockedNotices,
  composeReissuedNotice,
  composeUnlockedNotice,
  getUserActionErrorTextKey,
} from './format';
import { userDetailOptions, userKeys } from './queries';

import type { IUserDetail } from '@finny/shared';

import type { IUserNotice } from './types';

/**
 * The actions of the account page (FIN-01 UC 4.4 "issue a temporary password again" and UC 4.5).
 * Each one ends in `notices`: its sentence of success, or why it was refused. After any of them
 * the account and the lists are read again, because the buttons follow the account's state.
 */
export const useUserActions = (user: IUserDetail, arrivalNotices: IUserNotice[]) => {
  const { t } = useTranslation('user');
  const queryClient = useQueryClient();
  const [notices, setNotices] = useState(arrivalNotices);
  const [isLockAsked, setIsLockAsked] = useState(false);
  const company = useSessionQuery().data?.activeCompany?.name;

  const refresh = async (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: userKeys.all });
  const finish = (next: IUserNotice[]): void => {
    setNotices(next);
    void refresh();
  };
  /** Always `true`: for `onRefusal`, the page says why and the dialog closes. */
  const showFailure = (error: unknown, doneCode?: EApiErrorCode): boolean => {
    const text = t(getUserActionErrorTextKey(error, doneCode), { company });
    finish([{ tone: 'destructive', text }]);
    return true;
  };

  const reissue = usePasswordConfirmation({
    mutationFn: reissueTemporaryPassword,
    onSuccess: (issue) => finish([composeReissuedNotice(issue, t)]),
    onRefusal: (error) => showFailure(error),
  });
  const unlock = usePasswordConfirmation({
    mutationFn: unlockUser,
    onSuccess: (issue) => finish([composeUnlockedNotice(user, issue, t)]),
    // The dialog itself says that the owner has resigned (M1a) and stays open.
    onRefusal: (error) => {
      if (hasErrorCode(error, EApiErrorCode.UserResigned)) return false;
      return showFailure(error, EApiErrorCode.UserNotLocked);
    },
  });
  const emergencyLock = usePasswordConfirmation({
    mutationFn: emergencyLockUser,
    onSuccess: () =>
      finish([{ tone: 'success', text: t('emergencyLock.done', { name: user.name }) }]),
    onRefusal: (error) => showFailure(error, EApiErrorCode.UserLocked),
  });

  /** The check at save found a last holder (2a, 2b): the fresh account says of which companies. */
  const showLockBlockers = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: userKeys.detail(user.id) });
    const fresh = queryClient.getQueryData(userDetailOptions(user.id).queryKey);
    const blockers = fresh ? composeLockBlockerNotices(fresh, t) : [];
    setNotices(blockers.length > 0 ? blockers : [{ tone: 'destructive', text: t('action.stale') }]);
  };
  const lock = useMutation({
    mutationFn: lockUser,
    onSuccess: (result) => finish(composeLockedNotices(user, result, t)),
    onError: async (error) => {
      if (hasErrorCode(error, EApiErrorCode.LastHolder)) await showLockBlockers();
      else showFailure(error, EApiErrorCode.UserLocked);
    },
    onSettled: () => setIsLockAsked(false),
  });
  const removeTempLock = useMutation({
    mutationFn: removeTemporaryLock,
    onSuccess: () =>
      finish([{ tone: 'success', text: t('removeTempLock.done', { name: user.name }) }]),
    onError: (error) => {
      // Not "done by someone else": a temporary lock also ends by itself.
      showFailure(error);
    },
  });

  return {
    notices,
    showNotices: setNotices,
    /** Shows one notice and reads the account again: its roles and sessions changed. */
    report: (notice: IUserNotice) => finish([notice]),
    reissue,
    unlock,
    emergencyLock,
    removeTempLock: {
      isPending: removeTempLock.isPending,
      run: () => removeTempLock.mutate(user.id),
    },
    lock: {
      isAsked: isLockAsked,
      isPending: lock.isPending,
      // A last holder is told why at once, without the question (2a, 2b).
      ask: () => {
        if (user.lockBlockers.length > 0) setNotices(composeLockBlockerNotices(user, t));
        else setIsLockAsked(true);
      },
      cancel: () => setIsLockAsked(false),
      confirm: () => lock.mutate(user.id),
    },
  };
};
