import { useEffect, useRef } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { Outlet, useBlocker, useLocation, useNavigate } from 'react-router';

import { LeaveFormQuestion } from '@/features/approval';
import { sessionOptions } from '@/features/auth';
import {
  dismissCloseQuestions,
  hasUnsavedChanges,
  holdAddress,
  letAddressGo,
  releaseUnsavedChanges,
  useHasUnsavedChanges,
  useReleaseOfUnsavedChanges,
} from '@/lib';

/** Where the browser stands in the history, which React Router numbers; `null` when it does not say. */
const readHistoryIndex = (): number | null => {
  const state: unknown = window.history.state;
  const isNumbered = typeof state === 'object' && state !== null && 'idx' in state;
  return isNumbered && typeof state.idx === 'number' ? state.idx : null;
};

/** F5 and closing the tab: the browser asks in its own words, and only while there is a reason to. */
const useUnloadWarning = (isUnsaved: boolean): void => {
  useEffect(() => {
    if (!isUnsaved) return undefined;
    const warn = (event: BeforeUnloadEvent): void => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isUnsaved]);
};

/**
 * How many entries the address is away from the page shown, 0 when they agree. React Router undoes
 * a Back it blocks, but takes a second Back pressed before that for its own undoing, and leaves the
 * address behind.
 */
const useAddressGap = (): (() => number) => {
  const { key } = useLocation();
  const pageIndex = useRef<number | null>(null);

  useEffect(() => {
    pageIndex.current = readHistoryIndex();
  }, [key]);

  return () => {
    const index = readHistoryIndex();
    return index === null || pageIndex.current === null ? 0 : pageIndex.current - index;
  };
};

/**
 * Around the pages of the app (`router.tsx` names those that are not under it): leaving one with
 * unsaved input by the menu, a link, Back or Forward asks MSG-CHUNG-37 (FIN-01 mục 6 dòng 19 g;
 * FIN-02 mục 2.3 dòng 8). The one blocker for all of them, whatever number of forms is open: React
 * Router asks only the blocker registered last, so a page or a dialog under this has none of its
 * own. Nobody is asked when the session has ended, as it leaves the cache before the login page
 * opens. A save that ends while the question is open closes it, and the user goes where they were
 * going. The page keeps its own address meanwhile (`useHeldAddress`).
 */
export const LeaveGuard = () => {
  const queryClient = useQueryClient();
  const isUnsaved = useHasUnsavedChanges();
  const navigate = useNavigate();
  const getAddressGap = useAddressGap();
  /** Goes on with what was asked about. Held here: a save may ask for a page of its own meanwhile. */
  const goOn = useRef<(() => void) | null>(null);
  /**
   * The question was answered or taken back for good; React may render once more, and a timer below
   * run, before the router says so.
   */
  const isOver = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (!queryClient.getQueryData(sessionOptions.queryKey)) return false;
    if (currentLocation.pathname === nextLocation.pathname) return false;
    if (!hasUnsavedChanges() && goOn.current === null) return false;
    isOver.current = false;
    dismissCloseQuestions();
    holdAddress();
    return true;
  });
  useUnloadWarning(isUnsaved);
  // Should the guard itself go, no page is asked about any more.
  useEffect(() => letAddressGo, []);

  // A change of company went through meanwhile: it opens the home page, and this has nothing to add.
  useReleaseOfUnsavedChanges(() => {
    isOver.current = true;
    goOn.current = null;
    letAddressGo();
    blocker.reset?.();
  });

  useEffect(() => {
    if (blocker.state !== 'blocked') {
      goOn.current = null;
      letAddressGo();
      return undefined;
    }
    if (isOver.current) return undefined;
    if (isUnsaved) {
      goOn.current = blocker.proceed;
      return undefined;
    }
    // Saved, or a form read again: React Hook Form calls one clean for a render as its `values`
    // change under what is typed (`keepDirtyValues`). Only what is still saved a moment later is.
    const timer = setTimeout(() => {
      if (isOver.current || hasUnsavedChanges()) return;
      isOver.current = true;
      const proceed = goOn.current ?? blocker.proceed;
      goOn.current = null;
      letAddressGo();
      proceed();
    });
    return () => clearTimeout(timer);
  }, [blocker, isUnsaved]);

  const handleStay = (): void => {
    isOver.current = true;
    letAddressGo();
    blocker.reset?.();
    const gap = getAddressGap();
    if (gap !== 0) window.history.go(gap);
  };
  const handleLeave = (): void => {
    isOver.current = true;
    if (getAddressGap() === 0) {
      letAddressGo();
      blocker.proceed?.();
      return;
    }
    // The address is already on the page the user went back to: that page opens.
    releaseUnsavedChanges();
    const { pathname, search, hash } = window.location;
    void navigate({ pathname, search, hash }, { replace: true });
  };

  return (
    <>
      <Outlet />
      <LeaveFormQuestion
        isOpen={blocker.state === 'blocked' && isUnsaved}
        onLeave={handleLeave}
        onStay={handleStay}
      />
    </>
  );
};
