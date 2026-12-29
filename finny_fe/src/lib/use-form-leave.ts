import { useState } from 'react';

import { useCloseQuestion, useUnsavedChanges } from './use-unsaved-changes';

interface IFormLeaveOptions {
  /** `formState.isDirty`, read while rendering so that react-hook-form tracks it. */
  isDirty: boolean;
  /** Closes the form and drops what it holds. */
  onClose: () => void;
}

/**
 * The ways out of a form (FIN-02 mục 2.3 dòng 8; FIN-01 mục 6 dòng 19 g). "Hủy" and Esc call
 * `requestClose`: it closes at once while nothing was typed, and asks MSG-CHUNG-37 otherwise
 * (`question`, for `LeaveFormQuestion`). The menu, links, Back, Forward, a logout and a change of
 * the working company ask on their own, as the form is known to hold unsaved input. Whoever saves
 * the form and then opens another page calls `release` first.
 */
export const useFormLeave = ({ isDirty, onClose }: IFormLeaveOptions) => {
  const release = useUnsavedChanges(isDirty);
  const [isAsking, setIsAsking] = useState(false);
  // Saved while it asked, and still on the page: there is nothing left to ask about.
  if (isAsking && !isDirty) setIsAsking(false);

  useCloseQuestion(() => setIsAsking(false));

  return {
    requestClose: (): void => {
      if (isDirty) setIsAsking(true);
      else onClose();
    },
    question: {
      isOpen: isAsking,
      onStay: () => setIsAsking(false),
      onLeave: () => {
        setIsAsking(false);
        // Answered: what closing the form opens next is not asked about again.
        release();
        onClose();
      },
    },
    release,
  };
};
