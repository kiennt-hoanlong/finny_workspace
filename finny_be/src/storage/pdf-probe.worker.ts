import { parentPort, workerData } from 'node:worker_threads';

/** The bytes of the file, copied for this thread. */
const { bytes } = workerData as { bytes: Uint8Array<ArrayBuffer> };

/**
 * Opens the PDF and its first page, draws nothing. The library runs no script of the file and
 * fetches nothing: no address, character map, font or WebAssembly folder is given to it.
 */
const canBeRead = async (): Promise<boolean> => {
  const { getDocument, VerbosityLevel } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const opening = getDocument({
    data: bytes,
    verbosity: VerbosityLevel.ERRORS,
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: false,
    useWasm: false,
    isOffscreenCanvasSupported: false,
    isImageDecoderSupported: false,
    enableXfa: false,
  });
  try {
    const document = await opening.promise;
    await document.getPage(1);
    return true;
  } catch {
    // A password asked to open it, or a file too broken to find its first page.
    return false;
  } finally {
    await opening.destroy();
  }
};

void canBeRead().then((isReadable) => parentPort?.postMessage(isReadable));
