import { LARK_LINK_RETURN_PATH } from '@finny/shared';

import { LARK_TABS_CHANNEL, LARK_VISIT_KEY } from './config';

/** How a page that was open before comes back in the same tab. */
const RETURNS: readonly (NavigationTimingType | undefined)[] = ['reload', 'back_forward'];

const isNavigation = (entry: PerformanceEntry): entry is PerformanceNavigationTiming =>
  'type' in entry;

const readNavigationType = (): NavigationTimingType | undefined =>
  performance.getEntriesByType('navigation').find(isNavigation)?.type;

const isFromFinny = (): boolean =>
  document.referrer !== '' && new URL(document.referrer).origin === window.location.origin;

/** Remembers, for as long as the tab lives, that who opened it was asked about. */
export const markLarkVisit = (): void => window.sessionStorage.setItem(LARK_VISIT_KEY, '1');

/**
 * Whether this load of the page is someone opening Finny in Lark: the app, or a button of a message
 * (FIN-04 "Kiểm lại người mở"). A reload, the way back from the page of Lark that links an account,
 * and a page of Finny opened from another one go on with a visit already checked.
 */
export const isLarkOpening = (): boolean => {
  if (isFromFinny()) return false;
  if (window.sessionStorage.getItem(LARK_VISIT_KEY) === null) return true;
  return (
    !RETURNS.includes(readNavigationType()) && window.location.pathname !== LARK_LINK_RETURN_PATH
  );
};

const isPhone = (): boolean => /Mobile|Android/.test(window.navigator.userAgent);

/**
 * Lark on a computer opens a new tab for each address, so each button of a message would add one.
 * A tab that opens closes those of before, and the newest stays; one that `isBusy` stays too, for
 * nothing typed or being saved to be lost. Gives back what stops listening.
 */
export const keepOneLarkTab = (isOpening: boolean, isBusy: () => boolean): (() => void) => {
  if (isPhone()) return () => {};
  // The same channel sends and listens: a tab never hears itself.
  const channel = new BroadcastChannel(LARK_TABS_CHANNEL);
  channel.addEventListener('message', () => {
    if (!isBusy()) window.close();
  });
  if (isOpening) channel.postMessage(null);
  return () => channel.close();
};
