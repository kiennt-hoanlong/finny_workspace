import { useState } from 'react';

import { useRevealFieldMutation } from '../hooks';

import type { EEmployeePersonalField } from '@finny/shared';

/**
 * "Hiện" (QT-21a d f): the full numbers the user asked for, kept by the page while it is open and
 * never in the query cache. Each click asks the backend, which logs it.
 */
export const useRevealedNumbers = (employeeId: string) => {
  const [shown, setShown] = useState<Partial<Record<EEmployeePersonalField, string>>>({});
  const { mutate, isPending, error } = useRevealFieldMutation();
  const reveal = (field: EEmployeePersonalField): void =>
    mutate(
      { id: employeeId, field },
      { onSuccess: ({ value }) => setShown((current) => ({ ...current, [field]: value })) },
    );
  return { shown, reveal, isPending, error };
};
