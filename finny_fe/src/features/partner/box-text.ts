/**
 * A saved text as a box of one line holds it. A text that came from Excel may have line breaks: the
 * box would drop them and run the words together, so each one is a space.
 */
export const toBoxText = (saved: string | null): string =>
  (saved ?? '')
    .split(/[\r\n]+/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .join(' ');
