import { useRef } from 'react';

import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode, useIsMounted } from '@/lib';

import { composeCreateInput } from './account-view';
import { useCreateAccountMutation } from './hooks';

import type { IAccountView, ICreateAccountInput } from '@finny/shared';

import type { TAccountCreateFormInput } from './schemas';

/**
 * "Lưu" of "Thêm tài khoản con". The backend asks one thing at a time and saves nothing until it
 * is sent again with the answer: first 4d, the parent has entries, then 4e, no regulation yet.
 */
export const useAccountCreateSave = (
  parent: IAccountView,
  onAdded: (account: IAccountView) => void,
) => {
  const isMounted = useIsMounted();
  const afterAdded = useRef<(() => void) | undefined>(undefined);
  // In the mutation, not in `mutate`: a form left meanwhile is still told of (US-03 E138), but leads
  // nowhere.
  const {
    mutate,
    reset,
    variables: sent,
    isPending,
    error,
  } = useCreateAccountMutation((added) => {
    onAdded(added);
    if (isMounted()) afterAdded.current?.();
  });
  const hasEntries = hasErrorCode(error, EApiErrorCode.AccountParentHasEntries);
  const isRegulationMissing = hasErrorCode(error, EApiErrorCode.AccountRegulationMissing);

  const sendAgain = (answer: Partial<ICreateAccountInput>, then?: () => void): void => {
    if (!sent) return;
    afterAdded.current = then;
    mutate({ ...sent, ...answer });
  };

  return {
    submit: (values: TAccountCreateFormInput): void => mutate(composeCreateInput(values, parent)),
    isPending,
    error: hasEntries || isRegulationMissing ? null : error,
    /** 4d: the code of the child it is asked about. */
    entriesQuestion: hasEntries ? (error.mentions[1] ?? '') : null,
    acceptEntries: () => sendAgain({ acknowledgeParentEntries: true }),
    /** 4d "Không": back to the form as it was filled. */
    refuseEntries: reset,
    isRegulationMissing,
    saveAnyway: () => sendAgain({ acknowledgeMissingRegulation: true }),
    declareRegulation: (then: () => void) =>
      sendAgain({ acknowledgeMissingRegulation: true, isDeclaringRegulation: true }, then),
  };
};
