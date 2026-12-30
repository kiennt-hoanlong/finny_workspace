import { useRef, useState } from 'react';

import { EPartnerMergeSuggestionStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useSessionQuery } from '@/features/auth';
import { isLeaveAsked, releaseUnsavedChanges, useIsMounted } from '@/lib';

import {
  getPartnerPath,
  PARTNER_MERGE_HISTORY_HASH,
  PARTNER_MERGE_SUGGESTIONS_PATH,
} from './config';
import { getPartnerMergeErrorText, isMergeChangedByOthers } from './format';
import {
  useConfirmPartnerMergeMutation,
  useRejectPartnerMergeSuggestionMutation,
} from './use-partner-merge-suggestions';
import { usePartnerToast } from './use-partner-toast';

import type { ICodedRef, IPartnerMergeSuggestion } from '@finny/shared';

import type { TPartnerMergeCommand } from './format';
import type { TPartnerMergeConfirmInput, TPartnerMergeDoneState } from './schemas';

interface IPartnerMergeDecisionOptions {
  suggestion: IPartnerMergeSuggestion;
  /** When it was last read. */
  readAt: number;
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
   * The companies of the MISA reminder (QT-13.7 c), for a merge of this page that went through though
   * its answer was lost. Empty for a merge seen afterwards.
   */
  misaCompanies: ICodedRef[];
  /** That merge of this page: the outcome takes the focus. */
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
 * way does nothing. A merge leads to "Lịch sử gộp" of the partner kept, whose page reminds of MISA
 * (step 7), a rejection back to the list (3a). Once the page was left, or while the user is asked
 * about leaving it, either only says in the corner of the screen that it is done: the user goes where
 * they were going. A merge whose answer was lost shows here, once the suggestion is read again.
 */
export const usePartnerMergeDecision = ({
  suggestion,
  readAt,
  keepPartnerId,
}: IPartnerMergeDecisionOptions): IPartnerMergeDecisionState => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const toast = usePartnerToast();
  const userId = useSessionQuery().data?.id;
  const isMounted = useIsMounted();
  const isPageLeft = (): boolean => !isMounted() || isLeaveAsked();
  const confirmation = useConfirmPartnerMergeMutation(({ decision: mergeDone }) => {
    if (!mergeDone?.kept) return;
    toast.showMerged(mergeDone);
    if (isPageLeft()) return;
    // The card holds the code typed to merge the pair: nothing is left to confirm.
    releaseUnsavedChanges();
    void navigate(
      { pathname: getPartnerPath(mergeDone.kept.id), hash: PARTNER_MERGE_HISTORY_HASH },
      { state: { mergeDone } satisfies TPartnerMergeDoneState },
    );
  });
  const rejection = useRejectPartnerMergeSuggestionMutation((rejected) => {
    toast.showMergeRejected(rejected.first.partner, rejected.second.partner);
    if (isPageLeft()) return;
    // The card may hold a code or a note typed to merge the pair: nothing is left to confirm.
    releaseUnsavedChanges();
    void navigate(PARTNER_MERGE_SUGGESTIONS_PATH);
  });
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  /** When the last command failed: only a reading since then tells how that command ended. */
  const [failedAt, setFailedAt] = useState(0);
  // Up from the moment a command is sent to the moment it ends. The page learns of a command on
  // its way a moment after it is sent: a second click within that moment finds the buttons free
  // again (the card's check is over), but not this. Nothing calls `reset()` while it is up: that
  // would drop the callback that takes it down.
  const isSending = useRef(false);
  const { id, first, second, status, decision, viewer } = suggestion;
  const isPending = status === EPartnerMergeSuggestionStatus.Pending;
  const showCard = viewer.canDecide && isPending;
  const mergedCode = (first.partner.id === keepPartnerId ? second : first).partner.code;
  // The dialog goes with the card, and stays closed: a card that a later reading brings back (the
  // role given back) does not open it again by itself.
  if (isRejectOpen && !showCard) setIsRejectOpen(false);

  const getErrorText = (error: Error | null, command: TPartnerMergeCommand) => {
    // Decided by now, the suggestion says how: the command may have gone through though its answer
    // was lost. What someone else did first still has to be told.
    if (!error || (!isPending && !isMergeChangedByOthers(error))) return undefined;
    const isReadAgain = isPending && readAt >= failedAt;
    // Without a code of its own, the sentence names the code to type (3c), as the page reads it
    // now: a reading after the failure may have brought a new one.
    const { key, code = mergedCode } = getPartnerMergeErrorText(error, command, isReadAgain);
    return t(key, { code });
  };
  // Each command clears the failure of the other before it is sent: one at most is left.
  const confirmError = getErrorText(confirmation.error, 'confirm');
  const rejectError = getErrorText(rejection.error, 'reject');
  const outsideDialogError = confirmError ?? (isRejectOpen ? undefined : rejectError);
  const ending = {
    onError: () => setFailedAt(Date.now()),
    onSettled: () => {
      isSending.current = false;
    },
  };
  const isMergedAnyway =
    confirmation.isError &&
    status === EPartnerMergeSuggestionStatus.Merged &&
    decision?.decidedBy?.id === userId;
  const ownDecision = isMergedAnyway ? decision : null;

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
    misaCompanies: ownDecision?.misaCompanies ?? [],
    isDecidedHere: ownDecision !== null,
    confirm: (input) => {
      if (isSending.current) return;
      isSending.current = true;
      rejection.reset();
      confirmation.mutate({ id, input: { keepPartnerId, ...input } }, ending);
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
      rejection.mutate({ id, input: { reason } }, ending);
    },
    dismissReject: () => {
      // A rejection on its way goes on: the card, or the page, tells how it ended. A failure
      // already seen in the dialog is not told again.
      if (!isSending.current) rejection.reset();
      setIsRejectOpen(false);
    },
  };
};
