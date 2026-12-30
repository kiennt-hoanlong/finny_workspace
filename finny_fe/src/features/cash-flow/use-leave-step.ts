import { useState } from 'react';

import { useFormLeave } from '@/lib';

/**
 * The ways out of a box that leads to more than one place: closed, or on to another line. Each one
 * goes on with its own step, at once while nothing was typed, else after "Vẫn rời đi"
 * (MSG-CHUNG-37).
 */
export const useLeaveStep = (isDirty: boolean) => {
  const [nextStep, setNextStep] = useState<(() => void) | null>(null);
  const { question, requestClose } = useFormLeave({ isDirty, onClose: () => nextStep?.() });

  const leave = (step: () => void): void => {
    if (!isDirty) {
      step();
      return;
    }
    setNextStep(() => step);
    requestClose();
  };

  return { leave, question };
};
