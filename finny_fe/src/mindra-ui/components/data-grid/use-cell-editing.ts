import { useEffect, useRef, useState } from 'react';

import type { KeyboardEvent } from 'react';

/**
 * Basic cell editing (decided with the PO, Figma does not describe it):
 * click, Enter or F2 starts; Enter or leaving the field saves; Escape cancels.
 * After Enter or Escape the focus goes back to the cell.
 */
export const useCellEditing = <T>(value: T, onCommit: (next: T) => void) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const displayRef = useRef<HTMLButtonElement>(null);
  const shouldRefocus = useRef(false);
  // Enter then blur can both try to finish within one render: only the first one counts.
  const isEditingRef = useRef(false);
  // The value can change under an open cell: only what differs from this was typed.
  const openedWith = useRef(value);

  useEffect(() => {
    if (!isEditing && shouldRefocus.current) {
      shouldRefocus.current = false;
      displayRef.current?.focus();
    }
  }, [isEditing]);

  const start = () => {
    isEditingRef.current = true;
    openedWith.current = value;
    setDraft(value);
    setIsEditing(true);
  };

  const finish = (shouldSave: boolean, refocus: boolean, next: T = draft) => {
    if (!isEditingRef.current) return;
    isEditingRef.current = false;
    shouldRefocus.current = refocus;
    setIsEditing(false);
    if (shouldSave && next !== openedWith.current) onCommit(next);
  };

  const handleDisplayKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'F2') {
      event.preventDefault();
      start();
    }
  };

  /** Enter saves, Escape cancels; keys already handled by the editor are skipped. */
  const handleEditorKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.defaultPrevented) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      finish(true, true);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      finish(false, true);
    }
  };

  return {
    isEditing,
    draft,
    setDraft,
    displayRef,
    start,
    finish,
    handleDisplayKeyDown,
    handleEditorKeyDown,
  };
};
