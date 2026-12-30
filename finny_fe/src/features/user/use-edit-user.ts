import { useRef, useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import {
  getPasswordConfirmationErrorText,
  PASSWORD_REFUSAL_CODES,
  useSessionQuery,
} from '@/features/auth';
import { findStaleRecordText, formatClockTime, hasErrorCode, refreshAfterWrite } from '@/lib';

import { updateUser } from './api';
import {
  composeSavedNotice,
  getUserSaveErrorTextKey,
  isSameEmail,
  toUpdateUserInput,
} from './format';
import { userKeys } from './queries';

import type { IUserDetail } from '@finny/shared';

import type { TUserFormInput } from './schemas';
import type { IUpdateUserVariables, IUserNotice } from './types';

/**
 * Saves an edited account (FIN-01 UC 4.4, "edit") and hands `onSaved` the sentence of FIN-01
 * Bảng 3.6, even once the form was left; `onDone` is only called while it is still open. A new
 * email on someone else's account goes with the editor's own password (QT-03b).
 *
 * The password does not go through the variables of the mutation, which the mutation cache
 * keeps: it waits in a ref for the one call and is dropped when the call ends.
 */
export const useEditUser = (
  user: IUserDetail,
  { onSaved, onDone }: { onSaved: (notices: IUserNotice[]) => void; onDone: () => void },
) => {
  const { t, i18n } = useTranslation('user');
  const { t: tCommon } = useTranslation('common');
  const queryClient = useQueryClient();
  const password = useRef<string | undefined>(undefined);
  // The version the form was filled from: the account may be read again while it is open, and a
  // save over that newer version is for the server to refuse.
  const [openedVersion] = useState(user.updatedAt);
  const company = useSessionQuery().data?.activeCompany?.name;
  const { mutate, isPending, error, variables, submittedAt } = useMutation({
    mutationFn: async (sent: IUpdateUserVariables) => updateUser(sent, password.current),
    onSettled: () => {
      password.current = undefined;
    },
    // Not awaited: `onDone` comes after this, and need not wait for what is read again.
    onSuccess: (saved) => {
      queryClient.setQueryData(userKeys.detail(saved.id), saved);
      onSaved([composeSavedNotice(saved, !isSameEmail(saved.email, user.email), t)]);
      // A new name also shows on employee records, department heads and lists of people.
      void refreshAfterWrite(queryClient, [userKeys.lists(), userKeys.histories(saved.id)]);
    },
    // The list the form offered is out of date: the account is read again.
    onError: async (failure) => {
      if (!hasErrorCode(failure, EApiErrorCode.DefaultCompanyNotAllowed)) return;
      await queryClient.invalidateQueries({ queryKey: userKeys.detail(user.id) });
    },
  });

  const save = ({ password: typed, ...input }: TUserFormInput): void => {
    const isPasswordNeeded = !user.isSelf && !isSameEmail(input.email, user.email);
    password.current = isPasswordNeeded ? typed : undefined;
    mutate({ id: user.id, input: toUpdateUserInput(input, openedVersion) }, { onSuccess: onDone });
  };

  const isEmailTaken = hasErrorCode(error, EApiErrorCode.EmailTaken);
  const getErrorText = (): string | undefined => {
    if (!error || isEmailTaken) return undefined;
    if (!hasErrorCode(error, ...PASSWORD_REFUSAL_CODES)) {
      return findStaleRecordText(error, tCommon) ?? t(getUserSaveErrorTextKey(error), { company });
    }
    const { key, lockedUntil, failedAttempts } = getPasswordConfirmationErrorText(
      error,
      submittedAt,
    );
    const time = lockedUntil ? formatClockTime(lockedUntil, i18n.language) : undefined;
    return t(`common:${key}`, { time, attempts: failedAttempts });
  };

  return {
    save,
    isSaving: isPending,
    errorText: getErrorText(),
    takenEmail: isEmailTaken && variables ? variables.input.email : null,
  };
};
