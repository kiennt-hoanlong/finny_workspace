/**
 * Leaves Finny for a page of Lark, in the same tab: Lark sends the person back when they have
 * signed in. Kept apart so a test can stand in for the browser.
 */
export const leaveForLark = (url: string): void => {
  window.location.assign(url);
};
