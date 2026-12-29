import { useRef, useState } from 'react';

import { EPartnerMergeSuggestionStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { releaseUnsavedChanges, useIsMounted } from '@/lib';

import { PARTNER_MERGE_SUGGESTIONS_PATH } from './config';
import { getPartnerMergeErrorText } from './format';
import {
  useConfirmPartnerMergeMutation,
  useRejectPartnerMergeSuggestionMutation,
} from './use-partner-merge-suggestions';
import { usePartnerToast } from './use-partner-toast';

import type { ICodedRef, IPartnerMergeSuggestion } from '@finny/shared';

import type { TPartnerMergeCommand } from './format';
import type { TPartnerMergeConfirmInput } from './schemas';

interface IPartnerMergeDecisionOptions {
  suggestion: IPartnerMergeSuggestion;
  /** The partner to keep: the other one is merged into it. */
  keepPartnerId: string;
}

interface IPartnerMergeDecisionState {
  /** The card "Xác nhận": the suggestion waits, and the user may decide it (UC 4.9 1c). */
  showCard: boolean;
  /** The code to type in the card: the partner merged into the one kept. */
  mergedCode: string;
  /** A command is on its way: the card's buttons wait for it. */
  isDeciding: boolean;
  /** The merge is on its way. */
  isConfirming: boolean;
  /** The rejection is on its way. */
  isRejecting: boolean;
  /** The dialog "Không phải một đối tượng" shows. It goes with the card. */
  isRejectOpen: boolean;
  /**
   * Why the last command failed, translated, in one place only: in the dialog while it is open
   * for the rejection that failed, else in the card, else over the page once the suggestion read
   * again has no card (someone decided first, the user lost the role).
   */
  dialogError?: string;
  cardError?: string;
  pageError?: string;
  /**
   * The companies of the MISA reminder (QT-13.7 c), from the answer to this page's own merge:
   * shown once, to the accountant who merged. Empty for a merge seen afterwards.
   */
  misaCompanies: ICodedRef[];
  /** This page merged the two partners: the outcome takes the focus. */
  isDecidedHere: boolean;
  /** "Xác nhận gộp", with what the card checked. */
  confirm: (input: TPartnerMergeConfirmInput) => void;
  /** The card refused what was typed: why the last command failed no longer stands beside it. */
  clearError: () => void;
  /** "Không phải một đối tượng" in the card. */
  openReject: () => void;
  /** "Từ chối đề xuất" in the dialog, with the reason. */
  reject: (reason: string) => void;
  /** "Không" or Escape in the dialog. */
  dismissReject: () => void;
}

/**
 * Confirming and rejecting a merge suggestion on its compare page (UC 4.9 steps 5 to 7, design 4.9
 * steps 4 to 7). One command at a time, none sent again on its own: a click on a command on its
 * way does nothing. After a merge the page stays: the answer turns it into the suggestion decided,
 * which says what the merge did. A rejection goes back to the list (3a). Once the page was left,
 * either only says in the corner of the screen that it is done.
 */
export const usePartnerMergeDecision = ({
  suggestion,
  keepPartnerId,
}: IPartnerMergeDecisionOptions): IPartnerMergeDecisionState => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const toast = usePartnerToast();
  const isMounted = useIsMounted();
  const confirmation = useConfirmPartnerMergeMutation(({ decision }) => {
    if (!isMounted() && decision) toast.showMerged(decision);
  });
  const rejection = useRejectPartnerMergeSuggestionMutation((rejected) => {
    toast.showMergeRejected(rejected.first.partner, rejected.second.partner);
    if (!isMounted()) return;
    // The card may hold a code or a note typed to merge the pair: nothing is left to confirm.
    releaseUnsavedChanges();
    void navigate(PARTNER_MERGE_SUGGESTIONS_PATH);
  });
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  // Up from the moment a command is sent to the moment it ends. The page learns of a command on
  // its way a moment after it is sent: a second click within that moment finds the buttons free
  // again (the card's check is over), but not this. Nothing calls `reset()` while it is up: that
  // would drop the callback that takes it down.
  const isSending = useRef(false);
  const { id, first, second, status, viewer } = suggestion;
  const showCard = viewer.canDecide && status === EPartnerMergeSuggestionStatus.Pending;
  const mergedCode = (first.partner.id === keepPartnerId ? second : first).partner.code;
  // The dialog goes with the card, and stays closed: a card that a later reading brings back (the
  // role given back) does not open it again by itself.
  if (isRejectOpen && !showCard) setIsRejectOpen(false);

  const getErrorText = (error: Error | null, command: TPartnerMergeCommand) => {
    if (!error) return undefined;
    // Without a code of its own, the sentence names the code to type (3c), as the page reads it
    // now: a reading after the failure may have brought a new one.
    const { key, code = mergedCode } = getPartnerMergeErrorText(error, command);
    return t(key, { code });
  };
  // Each command clears the failure of the other before it is sent: one at most is left.
  const confirmError = getErrorText(confirmation.error, 'confirm');
  const rejectError = getErrorText(rejection.error, 'reject');
  const outsideDialogError = confirmError ?? (isRejectOpen ? undefined : rejectError);
  const release = (): void => {
    isSending.current = false;
  };

  return {
    showCard,
    mergedCode,
    isDeciding: confirmation.isPending || rejection.isPending,
    isConfirming: confirmation.isPending,
    isRejecting: rejection.isPending,
    isRejectOpen,
    dialogError: isRejectOpen ? rejectError : undefined,
    cardError: showCard ? outsideDialogError : undefined,
    pageError: showCard ? undefined : outsideDialogError,
    misaCompanies: confirmation.data?.decision?.misaCompanies ?? [],
    isDecidedHere: confirmation.isSuccess,
    confirm: (input) => {
      if (isSending.current) return;
      isSending.current = true;
      rejection.reset();
      confirmation.mutate({ id, input: { keepPartnerId, ...input } }, { onSettled: release });
    },
    clearError: () => {
      if (isSending.current) return;
      confirmation.reset();
      rejection.reset();
    },
    openReject: () => {
      if (isSending.current) return;
      // A failure the dialog showed before is not shown again.
      rejection.reset();
      setIsRejectOpen(true);
    },
    reject: (reason) => {
      if (isSending.current) return;
      isSending.current = true;
      confirmation.reset();
      rejection.mutate({ id, input: { reason } }, { onSettled: release });
    },
    dismissReject: () => {
      // A rejection on its way goes on: the card, or the page, tells how it ended. A failure
      // already seen in the dialog is not told again.
      if (!isSending.current) rejection.reset();
      setIsRejectOpen(false);
    },
  };
};
