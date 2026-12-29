import { useSyncExternalStore } from 'react';

import { isApiError } from './api-error';
import { isConnectionLost } from './error-text';

import type { FetchStatus } from '@tanstack/react-query';

/** What `useQuery` says of a read. */
interface IRead<T> {
  data: T | undefined;
  error: Error | null;
  fetchStatus: FetchStatus;
}

/** Why what is on screen could not be read again. */
interface IReloadFailure {
  /** No answer from Finny, or none asked for while offline (MSG-CHUNG-35). */
  isConnectionLost: boolean;
  requestId?: string | undefined;
}

/** Why a first read has nothing yet: being read or tried again, or held back while offline. */
type TReadWait = 'reading' | 'offline';

/** A failure to show in the place of the page: what `renderError` of a screen takes, and why. */
interface IReadFailure {
  error: Error;
  requestId: string | undefined;
  onRetry: () => void;
}

export interface IKeptRead<T> {
  data: T | undefined;
  failure: IReadFailure | null;
  /** Set while there is neither data nor a failure. */
  waiting: TReadWait | null;
  /** A request is on its way, whatever is shown meanwhile. */
  isReading: boolean;
  retry: () => void;
}

interface IReadView<T> {
  /** To show. Stays while reading it again fails. */
  data: T | undefined;
  /** To show in the place of the page. */
  failure: Error | null;
  /** To tell above the page, which stays. */
  reloadFailure: IReloadFailure | null;
  waiting: TReadWait | null;
}

export interface IKeptReadOptions {
  /**
   * What was read stays even when the server refuses to show it again (403) or has it no more (404).
   * For the choices a form is filled in with, and for a screen that has always kept its rows: going
   * would drop what the user typed. Off, such a refusal takes the page away.
   */
  isKeptWhenRefused?: boolean;
  /**
   * A failed reload that the screen tells in words of its own, where reading again cannot help, as
   * when someone else deleted the record: nothing is said of it above the page.
   */
  isToldByScreen?: (error: Error) => boolean;
}

/** The right to see it, or the thing itself, is gone. */
const isTakenAway = (error: unknown): boolean => isApiError(error, 403) || isApiError(error, 404);

const describeReload = (error: Error | null, fetchStatus: FetchStatus): IReloadFailure | null => {
  // An ended session leads to the login page by itself (FIN-01 UC 4.1, 6a).
  if (isApiError(error, 401)) return null;
  if (error) {
    return {
      isConnectionLost: isConnectionLost(error),
      requestId: isApiError(error) ? error.requestId : undefined,
    };
  }
  return fetchStatus === 'paused' ? { isConnectionLost: true } : null;
};

/**
 * What a screen does with its read (FIN-02 mục 2.3 dòng 7; FIN-01 mục 6 dòng 17, 19 c): data
 * first, then the error. A failure takes the place of the page only while there is nothing to
 * show, or when the server refuses what was shown, unless `isKeptWhenRefused`.
 */
export const readView = <T>(
  { data, error, fetchStatus }: IRead<T>,
  { isKeptWhenRefused = false, isToldByScreen }: IKeptReadOptions = {},
): IReadView<T> => {
  if (error && (data === undefined || (isTakenAway(error) && !isKeptWhenRefused))) {
    return { data: undefined, failure: error, reloadFailure: null, waiting: null };
  }
  if (data === undefined) {
    const waiting = fetchStatus === 'paused' ? 'offline' : 'reading';
    return { data, failure: null, reloadFailure: null, waiting };
  }
  const isTold = error !== null && isToldByScreen?.(error) === true;
  const reloadFailure = isTold ? null : describeReload(error, fetchStatus);
  return { data, failure: null, reloadFailure, waiting: null };
};

/** What stands where the choices of a dialog, or the dialog itself, will be. */
type TGateView =
  | { state: 'ready' }
  | { state: 'reading' }
  | { state: 'offline'; onRetry: () => void }
  | { state: 'failed'; error: Error; onRetry: () => void };

/**
 * The first reads a dialog or a list of choices stands on, as one (FIN-01 mục 6 dòng 17): asking
 * again asks only for those that failed or were held back.
 */
export const gateView = (reads: readonly IKeptRead<unknown>[]): TGateView => {
  const retryAll = (stopped: readonly IKeptRead<unknown>[]) => (): void =>
    stopped.forEach(({ retry }) => retry());
  // An ended session leads to the login page by itself (FIN-01 UC 4.1, 6a).
  // One that had read something keeps its error while it is read again: it is waited for too.
  const failed = reads.filter(
    ({ failure, isReading }) => failure && !isReading && !isApiError(failure.error, 401),
  );
  const error = failed[0]?.failure?.error;
  if (error) return { state: 'failed', error, onRetry: retryAll(failed) };
  const heldBack = reads.filter(({ waiting }) => waiting === 'offline');
  if (heldBack.length > 0) return { state: 'offline', onRetry: retryAll(heldBack) };
  return { state: reads.every(({ data }) => data !== undefined) ? 'ready' : 'reading' };
};

interface IFailedReload extends IReloadFailure {
  retry: () => void;
}

let failedReloads: readonly IFailedReload[] = [];
const followers = new Set<() => void>();

const replaceFailedReloads = (next: readonly IFailedReload[]): void => {
  failedReloads = next;
  followers.forEach((onChange) => onChange());
};

const follow = (onChange: () => void): (() => void) => {
  followers.add(onChange);
  return () => {
    followers.delete(onChange);
  };
};

export const getFailedReloads = (): readonly IFailedReload[] => failedReloads;

/** Follows the reloads that failed under what is on screen now. */
export const useFailedReloads = (): readonly IFailedReload[] =>
  useSyncExternalStore(follow, getFailedReloads);

/** Tells the page of one; returns how to take it back. */
export const addFailedReload = (reload: IFailedReload): (() => void) => {
  replaceFailedReloads([...failedReloads, reload]);
  return () => replaceFailedReloads(failedReloads.filter((other) => other !== reload));
};

/** All of them in one sentence: a lost connection only when every one is. */
export const summarizeFailedReloads = (
  reloads: readonly IReloadFailure[],
): IReloadFailure | null => {
  if (reloads.length === 0) return null;
  const others = reloads.filter((reload) => !reload.isConnectionLost);
  const told = others.length > 0 ? others : reloads;
  return {
    isConnectionLost: others.length === 0,
    requestId: told.find(({ requestId }) => requestId !== undefined)?.requestId,
  };
};

/** Asks again for each of them. */
export const retryFailedReloads = (): void => failedReloads.forEach(({ retry }) => retry());
