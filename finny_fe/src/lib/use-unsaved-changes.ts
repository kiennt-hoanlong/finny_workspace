import { useCallback, useEffect, useEffectEvent, useId, useSyncExternalStore } from 'react';

const dirtyForms = new Set<string>();
const followers = new Set<() => void>();
const closeQuestions = new Set<() => void>();
/** The questions about losing input that are on screen: "Vẫn rời đi?" and the like. */
const openQuestions = new Set<string>();
const questionFollowers = new Set<() => void>();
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

/**
 * The user has agreed to lose what every form holds: nothing asks about it again, and a question
 * open about it is over. For the moment between that answer and the page going away.
 */
export const releaseUnsavedChanges = (): void => {
  releases.forEach((onRelease) => onRelease());
  [...dirtyForms].forEach(forget);
};

/** Hears of `releaseUnsavedChanges`, which a form saved or closed by itself does not call. */
export const useReleaseOfUnsavedChanges = (onRelease: () => void): void => {
  const handleRelease = useEffectEvent(onRelease);
  useEffect(() => listenIn(releases, () => handleRelease()), []);
};

/**
 * A form calls this with `formState.isDirty`, so that an action that would drop its input (a
 * change of the working company, another page) asks first. Returns how to take the form out at
 * once: it is saved, and leads to another page before it renders again.
 */
export const useUnsavedChanges = (isDirty: boolean): (() => void) => {
  const formId = useId();

  useEffect(() => {
    if (!isDirty) return undefined;
    dirtyForms.add(formId);
    followers.forEach((onChange) => onChange());
    return () => forget(formId);
  }, [formId, isDirty]);

  return useCallback(() => forget(formId), [formId]);
};

const followQuestions = (onChange: () => void): (() => void) =>
  listenIn(questionFollowers, onChange);

/**
 * Whether the user is being asked about losing input. Read it when a check is answered late: what
 * it would open waits for no one, and never covers that question.
 */
export const isLeaveAsked = (): boolean => openQuestions.size > 0;

/** `isLeaveAsked`, for what gives way to the question while it shows. */
export const useIsLeaveAsked = (): boolean => useSyncExternalStore(followQuestions, isLeaveAsked);

/** The dialog that asks says while it does. */
export const useLeaveQuestionShown = (isShown: boolean): void => {
  const questionId = useId();
  useEffect(() => {
    if (!isShown) return undefined;
    openQuestions.add(questionId);
    questionFollowers.forEach((onChange) => onChange());
    return () => {
      openQuestions.delete(questionId);
      questionFollowers.forEach((onChange) => onChange());
    };
  }, [isShown, questionId]);
};

/** Whoever asks "Vẫn rời đi?" and the like by itself stops, as "Ở lại" does, when told to. */
export const useCloseQuestion = (onStay: () => void): void => {
  const handleDismiss = useEffectEvent(onStay);
  useEffect(() => listenIn(closeQuestions, () => handleDismiss()), []);
};

/** Another question is about to be asked: one question is on screen at a time. */
export const dismissCloseQuestions = (): void => closeQuestions.forEach((dismiss) => dismiss());
