import { useState } from 'react';

import { useMutation } from '@tanstack/react-query';

import { usePasswordConfirmation } from '@/features/auth';

import { approvePayrollRequest, checkPayrollApproval } from './api';
import { useRefreshAfterPayrollDecision } from './use-payroll-requests';

interface IPayrollApprovalOptions {
  requestId: string;
  onApproved: () => void;
}

/**
 * "Xác nhận" (UC 4.8, confirming step 3): the backend first says whether the request can still be
 * confirmed by this person (D3b, D3c, D3f, D3g); only then the password is asked for, once
 * (QT-03b). What refuses the request after the password (D3e) closes the question and is said in
 * the dialog.
 */
export const usePayrollApproval = ({ requestId, onApproved }: IPayrollApprovalOptions) => {
  const refresh = useRefreshAfterPayrollDecision();
  const [refusal, setRefusal] = useState<unknown>(null);
  const confirmation = usePasswordConfirmation({
    mutationFn: async (id: string, password: string) => approvePayrollRequest({ id, password }),
    onSuccess: () => {
      onApproved();
      void refresh();
    },
    onRefusal: (error) => {
      setRefusal(error);
      return true;
    },
  });
  const check = useMutation({
    mutationFn: checkPayrollApproval,
    onSuccess: () => confirmation.ask(requestId),
  });

  return {
    start: (): void => {
      setRefusal(null);
      check.mutate(requestId);
    },
    /** Forgets what the last attempt was told: another action of the dialog begins. */
    reset: (): void => {
      setRefusal(null);
      check.reset();
    },
    error: refusal ?? check.error,
    isPending: check.isPending || confirmation.dialog.isPending,
    passwordDialog: confirmation.dialog,
  };
};
