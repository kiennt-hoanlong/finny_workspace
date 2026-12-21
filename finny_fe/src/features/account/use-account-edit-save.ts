import { useState } from 'react';

import { isLooserControlLevel } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';

import { usePasswordConfirmation } from '@/features/auth';

import { composeUpdateInput } from './account-view';
import { unlockAccount } from './api';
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

/**
 * "Sửa": a stricter control level first reads the children it would raise (QT-81 c). None: saved
 * straight away; some: held in `raise` until `confirmRaise`, or dropped by `cancelRaise`.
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
  // Lifting the posting lock asks for the caller's password (FIN-02 mục 2.3 dòng 13).
  const unlock = usePasswordConfirmation({
    mutationFn: async (input: IUpdateAccountInput, password: string) =>
      unlockAccount({ id: account.id, input }, password),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: accountKeys.all });
      onSaved(saved);
    },
  });

  const save = (input: IUpdateAccountInput): void => {
    setRaise(null);
    if (input.postingLocked === false) unlock.ask(input);
    else update.mutate({ id: account.id, input }, { onSuccess: onSaved });
  };

  const submit = async (values: TAccountFormInput): Promise<void> => {
    const input = composeUpdateInput(account, values);
    const level = input.manualControlLevel;
    setCheckError(null);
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
    error: update.error ?? checkError,
    passwordDialog: unlock.dialog,
  };
};
