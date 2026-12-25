import { extname, join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { TurnQueue } from '../common/concurrency/turn-queue';

/**
 * `OPENED` without a password; `REFUSED`: it asks for one, or has no page; `TOO_HEAVY`: stopped, it
 * took too long or too much memory.
 */
export type TPdfProbe = 'OPENED' | 'REFUSED' | 'TOO_HEAVY';

/** A file of 20 MB takes a quarter of a second. */
const TIMEOUT_MS = 4_000;
/** How long a file waits for the ones before it: one thread at a time in this process. */
const TURN_TIMEOUT_MS = 4_000;
/**
 * The frontend server gives up on the whole upload after 15 seconds (`BACKEND_TIMEOUT_MS`): the rest
 * of them is for the file to come in and to be stored.
 */
export const LONGEST_PROBE_MS = TURN_TIMEOUT_MS + TIMEOUT_MS;
/** Of the thread. 20 MB of file take some 40 MB. */
const MEMORY_LIMIT_BYTES = 256 * 1024 * 1024;
const MEMORY_CHECK_MS = 25;

/** Beside this file: compiled in `dist`, and as it is written under Jest, which Node runs too. */
const WORKER_PATH = join(__dirname, `pdf-probe.worker${extname(__filename)}`);

const turns = new TurnQueue(TURN_TIMEOUT_MS);

interface IProbeLimits {
  timeoutMs?: number;
  memoryLimitBytes?: number;
}

const isOutOfMemory = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === 'ERR_WORKER_OUT_OF_MEMORY';

const runWorker = async (
  bytes: Buffer,
  { timeoutMs = TIMEOUT_MS, memoryLimitBytes = MEMORY_LIMIT_BYTES }: IProbeLimits,
): Promise<TPdfProbe> => {
  const worker = new Worker(WORKER_PATH, {
    workerData: { bytes: Uint8Array.from(bytes) },
    resourceLimits: { maxOldGenerationSizeMb: memoryLimitBytes / 1024 / 1024 },
    // Else it gets those of the process, with its keys, beside the bytes of a stranger.
    env: {},
    // What the library says of a file goes nowhere: the log is not for it.
    stdout: true,
    stderr: true,
  });
  let stop = (): void => undefined;
  try {
    return await new Promise<TPdfProbe>((resolve, reject) => {
      const timer = setTimeout(() => resolve('TOO_HEAVY'), timeoutMs);
      // `resourceLimits` counts objects, not the buffers a file inflates into.
      const memory = setInterval(() => {
        worker.getHeapStatistics().then(
          ({ external_memory: buffers }) => {
            if (buffers > memoryLimitBytes) {
              resolve('TOO_HEAVY');
            }
          },
          // The thread has ended meanwhile.
          () => undefined,
        );
      }, MEMORY_CHECK_MS);
      stop = () => {
        clearTimeout(timer);
        clearInterval(memory);
      };
      worker.once('message', (isReadable: boolean) => resolve(isReadable ? 'OPENED' : 'REFUSED'));
      worker.once('error', (error: Error) => {
        if (isOutOfMemory(error)) {
          resolve('TOO_HEAVY');
        } else {
          reject(error);
        }
      });
      worker.once('exit', () => reject(new Error('The PDF thread ended without an answer')));
    });
  } finally {
    stop();
    await worker.terminate();
  }
};

/**
 * Whether a PDF opens without a password, asked of pdf.js in a thread of its own: a file made to
 * hang or to swell is stopped with its thread, and requests go on meanwhile. Rejects when the
 * thread itself is broken, which says nothing of the file.
 */
export const probePdf = (bytes: Buffer, limits: IProbeLimits = {}): Promise<TPdfProbe> =>
  turns.run(() => runWorker(bytes, limits));
