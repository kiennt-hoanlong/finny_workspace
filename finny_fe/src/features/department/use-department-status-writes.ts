import { useState } from 'react';

import { hasOpenDialog, isLeaveAsked } from '@/lib';

import {
  useCheckDeactivationMutation,
  useDeactivateDepartmentMutation,
  useDepartmentToast,
  useReactivateDepartmentMutation,
} from './hooks';

import type { IDepartment } from '@finny/shared';

/**
 * UC 4.7, step 5. "Ngừng dùng" is checked by the backend as soon as it is pressed (5a, 5c), then
 * `question` holds the department to ask about; the backend checks again when it is confirmed.
 * "Dùng lại" acts at once.
 */
export const useDepartmentStatusWrites = () => {
  const [asked, setAsked] = useState<IDepartment | null>(null);
  const check = useCheckDeactivationMutation();
  const deactivate = useDeactivateDepartmentMutation();
  const reactivate = useReactivateDepartmentMutation();
  const { showDone, showRefusal } = useDepartmentToast();
  const close = (): void => setAsked(null);

  const stop = (): void => {
    if (!asked) return;
    deactivate.mutate(asked.id, {
      onSuccess: () => showDone('toast.deactivated', asked),
      onError: showRefusal,
      onSettled: close,
    });
  };

  return {
    isPending: deactivate.isPending || reactivate.isPending,
    isChecking: check.isPending,
    // The button stays enabled while the check runs: a disabled one loses the focus the question
    // gives back to it when it closes.
    askDeactivate: (department: IDepartment): void => {
      if (check.isPending) return;
      check.mutate(department.id, {
        onSuccess: () => {
          // Answered late, it opens over nothing else: the button is there to press again.
          if (!hasOpenDialog() && !isLeaveAsked()) setAsked(department);
        },
        onError: showRefusal,
      });
    },
    question: {
      department: asked,
      isPending: deactivate.isPending,
      onClose: close,
      onConfirm: stop,
    },
    reactivate: (department: IDepartment): void =>
      reactivate.mutate(department.id, {
        onSuccess: () => showDone('toast.reactivated', department),
        onError: showRefusal,
      }),
  };
};
