import { useState } from 'react';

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

  const stop = (department: IDepartment): void =>
    deactivate.mutate(department.id, {
      onSuccess: () => showDone('toast.deactivated', department),
      onError: showRefusal,
      onSettled: close,
    });

  return {
    isPending: check.isPending || deactivate.isPending || reactivate.isPending,
    askDeactivate: (department: IDepartment): void =>
      check.mutate(department.id, {
        onSuccess: () => setAsked(department),
        onError: showRefusal,
      }),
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
