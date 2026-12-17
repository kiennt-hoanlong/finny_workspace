/** How long a file's address lives after it was handed to the browser. */
const OBJECT_URL_LIFETIME_MS = 60_000;

const handOver = (blob: Blob, deliver: (url: string) => void): void => {
  const url = URL.createObjectURL(blob);
  deliver(url);
  setTimeout(() => URL.revokeObjectURL(url), OBJECT_URL_LIFETIME_MS);
};

/** Saves `blob` as `fileName` in the browser's downloads. */
export const saveBlob = (blob: Blob, fileName: string): void =>
  handOver(blob, (url) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
  });

/**
 * Shows `blob` in `tab`, a tab opened by the click that asked for it (opened later, the browser
 * would block it). Without a tab, the file is saved instead.
 */
export const showBlob = (
  blob: Blob,
  fileName: string,
  tab: { location: { assign: (url: string) => void } } | null,
): void => {
  if (!tab) {
    saveBlob(blob, fileName);
    return;
  }
  handOver(blob, (url) => tab.location.assign(url));
};
