import { useRef } from 'react';

import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useIsMounted } from '@/lib';

import { getPartnerMergeSuggestionPath } from './config';
import { getPartnerMergeErrorText } from './format';
import { useCreatePartnerMergeSuggestionMutation } from './use-partner-merge-suggestions';
import { usePartnerToast } from './use-partner-toast';

import type { ICreatePartnerMergeSuggestionInput } from '@finny/shared';

import type { TPartnerMergeLandingState } from './schemas';

interface IPartnerMergeSuggestCreation {
  /** The request is on its way: "Thêm đề xuất" waits for it. */
  isCreating: boolean;
  /**
   * Why the last request failed, translated, while its pair is the one picked. A request sent
   * before another partner was picked fails unseen: it tells nothing of the pair shown.
   */
  error?: string;
  /** "Thêm đề xuất", with the pair the form checked. */
  create: (input: ICreatePartnerMergeSuggestionInput) => void;
  /** Another partner was picked: why the last pair failed no longer holds. */
  clearError: () => void;
}

/** The compare page opens on the suggestion already waiting for the pair (1d), and says so. */
const EXISTING_SUGGESTION: TPartnerMergeLandingState = { mergeSuggestionNotice: 'existing' };

/**
 * "Thêm đề xuất" in the dialog of design 4.9 Bước 2 (UC 4.9 step 1). One request at a time, never
 * sent again on its own: a click or Enter while one is on its way does nothing. The suggestion
 * made opens on its compare page; so does the one that was already waiting for the pair (1d). A
 * dialog closed meanwhile opens nothing, but the user still hears that the suggestion was made.
 * `pickedId` is the second partner the form holds now.
 */
export const usePartnerMergeSuggestCreation = (pickedId: string): IPartnerMergeSuggestCreation => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const toast = usePartnerToast();
  const isMounted = useIsMounted();
  const creation = useCreatePartnerMergeSuggestionMutation(({ suggestion, isExisting }) => {
    if (!isExisting) toast.showMergeSuggested(suggestion.first.partner, suggestion.second.partner);
    if (!isMounted()) return;
    void navigate(getPartnerMergeSuggestionPath(suggestion.id), {
      state: isExisting ? EXISTING_SUGGESTION : null,
    });
  });
  // Up from the moment the request is sent to the moment it ends. The dialog learns of a request
  // on its way a moment after it is sent: a second click within that moment finds the button free
  // again (the form's check is over), but not this. Nothing calls `reset()` while it is up: that
  // would drop the callback that takes it down.
  const isSending = useRef(false);
  // `clearError` cannot drop the failure of a request on its way, so the pair the request was sent
  // for tells whether its failure is still about the partner picked.
  const isPickSent = creation.variables?.secondPartnerId === pickedId;
  const getErrorText = (error: Error): string => {
    const { key, code } = getPartnerMergeErrorText(error, 'create');
    return t(key, { code });
  };

  return {
    isCreating: creation.isPending,
    error: creation.error && isPickSent ? getErrorText(creation.error) : undefined,
    create: (input) => {
      if (isSending.current) return;
      isSending.current = true;
      creation.mutate(input, {
        onSettled: () => {
          isSending.current = false;
        },
      });
    },
    clearError: () => {
      if (!isSending.current) creation.reset();
    },
  };
};
