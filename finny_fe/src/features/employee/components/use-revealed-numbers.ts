import { useRef, useState } from 'react';

import { useRevealFieldMutation } from '../hooks';

import type { EEmployeePersonalField } from '@finny/shared';

/**
 * "Hiện" (QT-21a d f): the full numbers the user asked for, kept by the page while it is open and
 * never in the query cache. Each click asks the backend, which logs it. "Ẩn" drops one (QT-21a j), a
 * save drops them all (h).
 */
export const useRevealedNumbers = (employeeId: string) => {
  const [shown, setShown] = useState<Partial<Record<EEmployeePersonalField, string>>>({});
  const { mutate, isPending, error } = useRevealFieldMutation();
  // Counts the saves: a number asked for before one may be the old number.
  const saves = useRef(0);
  const reveal = (field: EEmployeePersonalField): void => {
    const askedAt = saves.current;
    mutate(
      { id: employeeId, field },
      {
        onSuccess: ({ value }) => {
          if (askedAt === saves.current) setShown((current) => ({ ...current, [field]: value }));
        },
      },
    );
  };
  const hide = (field: EEmployeePersonalField): void =>
    setShown((current) => ({ ...current, [field]: undefined }));
  const hideAll = (): void => {
    saves.current += 1;
    setShown({});
  };
  return { shown, reveal, hide, hideAll, isPending, error };
};
