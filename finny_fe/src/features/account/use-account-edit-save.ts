import { useState } from 'react';

import { isLooserControlLevel } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';

import { usePasswordConfirmation } from '@/features/auth';
import { refreshAfterWrite } from '@/lib';

import { composeUpdateInput } from './account-view';
import { updateAccountWithPassword } from './api';
import { useUpdateAccountMutation } from './hooks';
import { accountKeys, accountRaisePreviewOptions } from './queries';

import type {
  EManualControlLevel,
  IAccountRaisePreview,
  IAccountView,
  IUpdateAccountInput,
} from '@finny/shared';

import type { TAccountFormInput } from './schemas';

/** A save held until the children it raises are confirmed (issue #5). */
export interface IPendingRaise extends IAccountRaisePreview {
  input: IUpdateAccountInput;
  level: EManualControlLevel;
}

/** What the password dialog says it is asked for: `password.<value>`. */
type TPasswordReason = 'unlock' | 'controlLevel';

/**
 * The change of a save the backend asks the caller's password for (FIN-02 mục 2.3 dòng 13); `null`
 * for none. One save lifting the lock and changing the level is asked once, as an unlock (issue
 * #81).
 */
const getPasswordReason = (input: IUpdateAccountInput): TPasswordReason | null => {
  if (input.postingLocked === false) return 'unlock';
  return input.manualControlLevel === undefined ? null : 'controlLevel';
};

/**
 * "Sửa": a stricter control level first reads the children it would raise (QT-81 c). None: saved
 * straight away; some: held in `raise` until `confirmRaise`, or dropped by `cancelRaise`. The
 * password comes last, once for the whole save. `account` is the one the dialog was
 * opened with, whose version is sent (mục 2.3 dòng 6).
 */
export const useAccountEditSave = (
  account: IAccountView,
  onSaved: (account: IAccountView) => void,
) => {
  const queryClient = useQueryClient();
  const update = useUpdateAccountMutation();
  const [raise, setRaise] = useState<IPendingRaise | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [checkError, setCheckError] = useState<unknown>(null);
  const [passwordReason, setPasswordReason] = useState<TPasswordReason>('controlLevel');
  const [refusal, setRefusal] = useState<unknown>(null);
  const confirmation = usePasswordConfirmation({
    // Done once the chart is read again: the next "Sửa" starts from the new version.
    mutationFn: async (input: IUpdateAccountInput, password: string) => {
      const saved = await updateAccountWithPassword({ id: account.id, input }, password);
      await refreshAfterWrite(queryClient, [accountKeys.all]);
      return saved;
    },
    onSuccess: onSaved,
    // Another password would not help: the form says why.
    onRefusal: (error) => {
      setRefusal(error);
      return true;
    },
  });

  const save = (input: IUpdateAccountInput): void => {
    setRaise(null);
    const reason = getPasswordReason(input);
    if (reason === null) {
      update.mutate({ id: account.id, input }, { onSuccess: onSaved });
      return;
    }
    setPasswordReason(reason);
    confirmation.ask(input);
  };

  const submit = async (values: TAccountFormInput): Promise<void> => {
    const input = composeUpdateInput(account, values);
    const level = input.manualControlLevel;
    setCheckError(null);
    setRefusal(null);
    update.reset();
    if (level === undefined || !isLooserControlLevel(account.manualControlLevel, level)) {
      save(input);
      return;
    }
    setIsChecking(true);
    try {
      const preview = await queryClient.query(accountRaisePreviewOptions(account.id, level));
      if (preview.codes.length + preview.otherCompanyCount === 0) save(input);
      else setRaise({ ...preview, input, level });
    } catch (error) {
      setCheckError(error);
    } finally {
      setIsChecking(false);
    }
  };

  return {
    submit,
    raise,
    confirmRaise: () => raise && save(raise.input),
    cancelRaise: () => setRaise(null),
    isPending: update.isPending || isChecking,
    error: update.error ?? checkError ?? refusal,
    passwordDialog: confirmation.dialog,
    passwordReason,
  };
};
