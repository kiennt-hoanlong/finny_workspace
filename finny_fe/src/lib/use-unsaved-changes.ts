import { useCallback, useEffect, useEffectEvent, useId, useSyncExternalStore } from 'react';

/**
 * What is asked when a form is left, translated, in place of MSG-CHUNG-37: for a form whose spec
 * has a question of its own.
 */
export interface ILeaveWords {
  question: string;
  /** What would be lost, under the question. */
  consequence: string;
  stayLabel: string;
  leaveLabel: string;
  isDestructive: boolean;
}

/** The forms that hold unsaved input, each with the words it is asked about in, if any. */
const dirtyForms = new Map<string, ILeaveWords | null>();
const followers = new Set<() => void>();
const closeQuestions = new Set<() => void>();
const releases = new Set<() => void>();

const listenIn = (listeners: Set<() => void>, listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const forget = (formId: string): void => {
  if (dirtyForms.delete(formId)) followers.forEach((follow) => follow());
};

const follow = (onChange: () => void): (() => void) => listenIn(followers, onChange);

/** Whether any form on the page holds input that was not saved. Read it when the user acts. */
export const hasUnsavedChanges = (): boolean => dirtyForms.size > 0;

/** `hasUnsavedChanges`, for what changes with it while the user does nothing. */
export const useHasUnsavedChanges = (): boolean => useSyncExternalStore(follow, hasUnsavedChanges);

const findLeaveWords = (): ILeaveWords | null =>
  [...dirtyForms.values()].find((words) => words !== null) ?? null;

/** The words of a form that has its own, which win over MSG-CHUNG-37 of any other. */
export const useLeaveWords = (): ILeaveWords | null => useSyncExternalStore(follow, findLeaveWords);

/**
 * The user has agreed to lose what every form holds: nothing asks about it again, and a question
 * open about it is over. For the moment between that answer and the page going away.
 */
export const releaseUnsavedChanges = (): void => {
  releases.forEach((onRelease) => onRelease());
  [...dirtyForms.keys()].forEach(forget);
};

/** Hears of `releaseUnsavedChanges`, which a form saved or closed by itself does not call. */
export const useReleaseOfUnsavedChanges = (onRelease: () => void): void => {
  const handleRelease = useEffectEvent(onRelease);
  useEffect(() => listenIn(releases, () => handleRelease()), []);
};

/**
 * A form calls this with `formState.isDirty`, so that an action that would drop its input (a
 * change of the working company, another page) asks first. Returns how to take the form out at
 * once: it is saved, and leads to another page before it renders again. `words` replace the
 * question of `LeaveGuard`.
 */
export const useUnsavedChanges = (isDirty: boolean, words?: ILeaveWords): (() => void) => {
  const formId = useId();

  useEffect(() => {
    if (!isDirty) return undefined;
    dirtyForms.set(formId, null);
    followers.forEach((onChange) => onChange());
    return () => forget(formId);
  }, [formId, isDirty]);

  const { question, consequence, stayLabel, leaveLabel, isDestructive } = words ?? {};
  // Apart from the above: other words leave the form where it is, a question open about it too.
  useEffect(() => {
    if (!dirtyForms.has(formId) || question === undefined) return;
    if (consequence === undefined || stayLabel === undefined || leaveLabel === undefined) return;
    dirtyForms.set(formId, {
      question,
      consequence,
      stayLabel,
      leaveLabel,
      isDestructive: isDestructive === true,
    });
    followers.forEach((onChange) => onChange());
  }, [formId, isDirty, question, consequence, stayLabel, leaveLabel, isDestructive]);

  return useCallback(() => forget(formId), [formId]);
};

/** Whoever asks "Vẫn rời đi?" and the like by itself stops, as "Ở lại" does, when told to. */
export const useCloseQuestion = (onStay: () => void): void => {
  const handleDismiss = useEffectEvent(onStay);
  useEffect(() => listenIn(closeQuestions, () => handleDismiss()), []);
};

/** Another question is about to be asked: one question is on screen at a time. */
export const dismissCloseQuestions = (): void => closeQuestions.forEach((dismiss) => dismiss());
