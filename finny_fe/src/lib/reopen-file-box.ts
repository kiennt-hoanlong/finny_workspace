import { flushSync } from 'react-dom';

/**
 * "Tải lại" under a file field whose upload got no answer (MSG-CHUNG-35): empties the field, then
 * opens its file box again. A file is never sent again on its own.
 */
export const reopenFileBox = (inputId: string, clear: () => void): void => {
  // The box shows only in an empty field, and opens only within the press of the user.
  flushSync(clear);
  const box = document.getElementById(inputId);
  if (!(box instanceof HTMLInputElement)) return;
  // Without this the browser reports no change when the same file is picked.
  box.value = '';
  // The button pressed is gone: the keyboard goes on from the field, a file picked or not.
  box.focus();
  box.click();
};
