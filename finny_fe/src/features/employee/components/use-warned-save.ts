import { useState } from 'react';

import { readWarning } from '../format';

import type { EEmployeeWarning } from '@finny/shared';

/**
 * The warnings that ask before a save goes through (N1c, step 3, 5j, Đ2f, Đ2g, X1): the backend
 * answers one; once the user accepts it, the same request is sent again with it acknowledged, until
 * none is left.
 */
export const useWarnedSave = () => {
  const [acknowledged, setAcknowledged] = useState<EEmployeeWarning[]>([]);
  const [warning, setWarning] = useState<{ code: EEmployeeWarning; mentions: string[] } | null>(
    null,
  );
  /** Whether the failure was a warning: then it shows instead of a refusal. */
  const take = (error: unknown): boolean => {
    const asked = readWarning(error);
    setWarning(asked);
    return asked !== null;
  };
  const accept = (): EEmployeeWarning[] => {
    const next = warning ? [...acknowledged, warning.code] : acknowledged;
    setAcknowledged(next);
    setWarning(null);
    return next;
  };
  const reset = (): void => {
    setAcknowledged([]);
    setWarning(null);
  };
  return { acknowledged, warning, take, accept, reset };
};
