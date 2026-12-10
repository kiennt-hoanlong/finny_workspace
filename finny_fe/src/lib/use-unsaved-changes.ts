import { useEffect, useId } from 'react';

const dirtyForms = new Set<string>();

/** Whether any form on the page holds input that was not saved. Read it when the user acts. */
export const hasUnsavedChanges = (): boolean => dirtyForms.size > 0;

/**
 * A form calls this with `formState.isDirty`, so that an action that would drop its input (a
 * change of the working company) asks first.
 */
export const useUnsavedChanges = (isDirty: boolean): void => {
  const formId = useId();

  useEffect(() => {
    if (!isDirty) return undefined;
    dirtyForms.add(formId);
    return () => {
      dirtyForms.delete(formId);
    };
  }, [formId, isDirty]);
};
