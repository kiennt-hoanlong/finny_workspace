import { useState } from 'react';

import { hasUnsavedChanges, useCloseQuestion } from '@/lib';

/**
 * Lựa chọn bước 3a: a change of the year or of the tab only writes the address, which the router
 * does not see, so whoever makes it asks here first. `leave` runs at once when nothing is unsaved.
 */
export const useLeaveQuestion = () => {
  const [pending, setPending] = useState<(() => unknown) | null>(null);
  useCloseQuestion(() => setPending(null));

  return {
    ask: (leave: () => unknown) => {
      if (hasUnsavedChanges()) setPending(() => leave);
      else leave();
    },
    question: {
      isOpen: pending !== null,
      onStay: () => setPending(null),
      onLeave: () => {
        setPending(null);
        pending?.();
      },
    },
  };
};
