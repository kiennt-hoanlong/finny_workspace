import { useState } from 'react';

import { EApiErrorCode, EPartnerCodeChangeStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import {
  useApprovePartnerCodeChangeMutation,
  useRejectPartnerCodeChangeMutation,
  useWithdrawPartnerCodeChangeMutation,
} from './use-partner-code-changes';
import { usePartnerToast } from './use-partner-toast';

import type { TPartnerCodeChangeStepRole } from '@finny/shared';

/**
 * What a viewer does on the page of a request (design 4.10): its sender withdraws it, and the
 * approver whose turn it is approves or rejects the step. The page keeps the outcomes, because
 * the dialog and the card that send a command are gone once it is carried out. `readAt` is when the
 * request on the page was read, `null` when the last try to read it failed.
 */
export const usePartnerCodeChangeCommands = (changeId: string, readAt: number | null) => {
  const toast = usePartnerToast();
  const { t } = useTranslation('partner');
  const { showToast } = useToast();
  const withdrawal = useWithdrawPartnerCodeChangeMutation();
  const approval = useApprovePartnerCodeChangeMutation((change, { input }) => {
    toast.showCodeChangeApproved(change, input.role);
  });
  const rejection = useRejectPartnerCodeChangeMutation(toast.showCodeChangeRejected);
  const [isWithdrawalOpen, setIsWithdrawalOpen] = useState(false);

  const openWithdrawal = (): void => {
    setIsWithdrawalOpen(true);
  };
  /** "Không" or Escape: the failure the dialog showed goes with it. */
  const dismissWithdrawal = (): void => {
    setIsWithdrawalOpen(false);
    withdrawal.reset();
  };
  const confirmWithdrawal = (): void => {
    withdrawal.mutate(changeId, {
      // UC 4.10 3d: the page stays, and the corner of the screen says it is done (MSG-CHUNG-45).
      onSuccess: ({ oldCode, newCode }) => {
        setIsWithdrawalOpen(false);
        showToast(t('codeChange.withdraw.done', { oldCode, newCode }));
      },
      // Someone decided the request meanwhile: the page says so, over the request as it stands.
      onError: (error) => {
        if (hasErrorCode(error, EApiErrorCode.PartnerCodeChangeDecided)) setIsWithdrawalOpen(false);
      },
    });
  };

  const approve = (role: TPartnerCodeChangeStepRole): void => {
    rejection.reset();
    approval.mutate({ id: changeId, input: { role } });
  };
  const reject = (role: TPartnerCodeChangeStepRole, reason: string): void => {
    approval.reset();
    rejection.mutate({ id: changeId, input: { role, reason } });
  };
  /** The card asks for a reason: why the last decision failed no longer stands beside it. */
  const clearDecisionError = (): void => {
    approval.reset();
    rejection.reset();
  };

  /** The failure for the page to explain. The dialog explains a failed withdrawal while open. */
  const failed = [approval, rejection, ...(isWithdrawalOpen ? [] : [withdrawal])].find(
    ({ error }) => error !== null,
  );
  const isAnsweredByRead =
    failed !== undefined &&
    readAt !== null &&
    readAt >= failed.submittedAt &&
    hasErrorCode(failed.error, EApiErrorCode.CompanyInactive);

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
    /**
     * Without the refusal of an inactive company once the request was read after the command: the
     * request itself then says whether its company is inactive.
     */
    error: failed && !isAnsweredByRead ? failed.error : null,
    /**
     * The request once the caller approved its last step: it names the companies whose MISA
     * needs the new code too. Gone when the page is left, so the reminder shows once (QT-25 d).
     */
    approved: approval.data?.status === EPartnerCodeChangeStatus.Approved ? approval.data : null,
  };
};
