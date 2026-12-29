import { useState } from 'react';

import {
  EApiErrorCode,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
} from '@finny/shared';

import { useSessionQuery } from '@/features/auth';
import { hasErrorCode, isLeaveAsked, useIsMounted } from '@/lib';

import {
  useApprovePartnerCodeChangeMutation,
  useRejectPartnerCodeChangeMutation,
  useWithdrawPartnerCodeChangeMutation,
} from './use-partner-code-changes';
import { usePartnerToast } from './use-partner-toast';

import type { IPartnerCodeChange, TPartnerCodeChangeStepRole } from '@finny/shared';

/**
 * What a viewer does on the page of a request (design 4.10): its sender withdraws it, and the
 * approver whose turn it is approves or rejects the step. The page keeps the outcomes, because
 * the dialog and the card that send a command are gone once it is carried out. `readAt` is when
 * `change` was last read.
 */
export const usePartnerCodeChangeCommands = (change: IPartnerCodeChange, readAt: number) => {
  const { id, status, steps } = change;
  const isPending = status === EPartnerCodeChangeStatus.Pending;
  const toast = usePartnerToast();
  const isMounted = useIsMounted();
  const userId = useSessionQuery().data?.id;
  const [isWithdrawalOpen, setIsWithdrawalOpen] = useState(false);
  /** When the last command failed: only a reading since then tells how that command ended. */
  const [failedAt, setFailedAt] = useState(0);
  // UC 4.10 3d: the page stays, and the corner of the screen says it is done.
  const withdrawal = useWithdrawPartnerCodeChangeMutation((withdrawn) => {
    setIsWithdrawalOpen(false);
    toast.showCodeChangeWithdrawn(withdrawn);
  });
  const approval = useApprovePartnerCodeChangeMutation((approved, { input }) => {
    const isPageLeft = !isMounted() || isLeaveAsked();
    toast.showCodeChangeApproved(approved, input.role, { isPageLeft });
  });
  const rejection = useRejectPartnerCodeChangeMutation(toast.showCodeChangeRejected);
  // It failed, and the request read since is closed: the page tells how, with nothing to withdraw.
  if (isWithdrawalOpen && withdrawal.isError && !isPending) setIsWithdrawalOpen(false);

  const openWithdrawal = (): void => {
    setIsWithdrawalOpen(true);
  };
  /** "Không" or Escape: the failure the dialog showed goes with it. */
  const dismissWithdrawal = (): void => {
    setIsWithdrawalOpen(false);
    withdrawal.reset();
  };
  /** Another command is sent, or the card asks for a reason: the last failure no longer stands. */
  const clearDecisionError = (): void => {
    approval.reset();
    rejection.reset();
  };
  const noteFailure = (): void => setFailedAt(Date.now());
  const confirmWithdrawal = (): void => {
    clearDecisionError();
    withdrawal.mutate(id, {
      // Someone decided the request meanwhile: the page says so, over the request as it stands.
      onError: (error) => {
        noteFailure();
        if (hasErrorCode(error, EApiErrorCode.PartnerCodeChangeDecided)) setIsWithdrawalOpen(false);
      },
    });
  };
  const approve = (role: TPartnerCodeChangeStepRole): void => {
    rejection.reset();
    approval.mutate({ id, input: { role } }, { onError: noteFailure });
  };
  const reject = (role: TPartnerCodeChangeStepRole, reason: string): void => {
    approval.reset();
    rejection.mutate({ id, input: { role, reason } }, { onError: noteFailure });
  };

  /** The failure for the page to explain. The dialog explains a failed withdrawal while open. */
  const failedDecision = [approval, rejection].find(({ error }) => error !== null);
  const failed = failedDecision ?? (withdrawal.error && !isWithdrawalOpen ? withdrawal : null);
  /** The step a failed decision was about; none for a withdrawal. */
  const failedStep = steps.find(({ role }) => role === failedDecision?.variables?.input.role);
  const isStillAskedFor = failedStep
    ? failedStep.status === EPartnerCodeChangeStepStatus.Waiting
    : isPending;
  const isReadSince = failed !== null && readAt >= failedAt;
  // Read since the failure, the request says by itself that its company is inactive, or that it no
  // longer waits: a command may have gone through though its answer was lost. That someone else was
  // first still has to be told.
  const isAnsweredByRead =
    isReadSince &&
    (hasErrorCode(failed.error, EApiErrorCode.CompanyInactive) ||
      (!isStillAskedFor && !hasErrorCode(failed.error, EApiErrorCode.PartnerCodeChangeDecided)));
  const failedApproval = isReadSince && failed === approval ? failedStep : undefined;
  const lastApproved = steps.findLast(
    (step) => step.status === EPartnerCodeChangeStepStatus.Approved,
  );
  // It changed the code all the same: nothing else would remind the caller of MISA.
  const isApprovedAnyway = failedApproval !== undefined && lastApproved?.decidedBy?.id === userId;
  const approved = approval.data ?? (isApprovedAnyway ? change : undefined);

  return {
    withdrawal: {
      isOpen: isWithdrawalOpen,
      isPending: withdrawal.isPending,
      error: withdrawal.error,
      open: openWithdrawal,
      dismiss: dismissWithdrawal,
      confirm: confirmWithdrawal,
    },
    decision: {
      isApproving: approval.isPending,
      isRejecting: rejection.isPending,
      approve,
      reject,
      clearError: clearDecisionError,
    },
    error: failed && !isAnsweredByRead ? failed.error : null,
    /** The step whose approval failed, known from the request read since; `null` otherwise. */
    failedApproval: failedApproval?.role ?? null,
    /**
     * The request once the caller approved its last step: it names the companies whose MISA
     * needs the new code too. Gone when the page is left, so the reminder shows once (QT-25 d).
     */
    approved: approved?.status === EPartnerCodeChangeStatus.Approved ? approved : null,
  };
};
