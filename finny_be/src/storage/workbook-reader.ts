import { fork } from 'node:child_process';
import { extname, join } from 'node:path';
import { TurnQueue } from '../common/concurrency/turn-queue';
import { IZipEntry, readZipEntries } from './workbook-check';

/**
 * A cell that is not empty and has no value to read. `error`: what Excel shows in it, "#N/A"; empty
 * for a formula that another program saved without what it comes to.
 */
export interface IWorkbookBrokenCell {
  error: string;
}

/** Text is trimmed and never empty; a day is midnight UTC. */
export type TWorkbookCell = string | number | boolean | Date | IWorkbookBrokenCell | null;

export const isBrokenCell = (cell: TWorkbookCell | undefined): cell is IWorkbookBrokenCell =>
  typeof cell === 'object' && cell !== null && 'error' in cell;

export interface IWorkbookSheet {
  name: string;
  /** The rows with anything in them, the header among them. */
  filledRowCount: number;
  /** Row 1 of Excel first, the empty ones in their places. `null` past `maxFilledRows`. */
  rows: TWorkbookCell[][] | null;
}

/**
 * `UNREADABLE`: not an Excel file, or a broken one. `TOO_HEAVY`: stopped, it took too long or too
 * much memory.
 */
export type TWorkbookFailure = 'UNREADABLE' | 'TOO_HEAVY';

export type TWorkbookReading =
  { sheets: IWorkbookSheet[]; refusal: null } | { sheets: null; refusal: TWorkbookFailure };

/** 10 000 rows of 19 columns take a fifth of a second, a file of 10 MB up to two. */
const TIMEOUT_MS = 8_000;
/** How long a file waits for the ones before it: one at a time in this process. */
const TURN_TIMEOUT_MS = 8_000;
/**
 * Of the objects of the reader, and again of the bytes it holds the file in. Every sound file of
 * 10 MB that was tried is read within it, by a process of up to 750 MB (docs/operations.md, mục 15).
 */
const MEMORY_LIMIT_BYTES = 384 * 1024 * 1024;

const BYTES_PER_MB = 1024 * 1024;

/** Beside this file: compiled in `dist`, and as it is written under Jest, which Node runs too. */
const READER_PATH = join(__dirname, `workbook-reader.process${extname(__filename)}`);

const turns = new TurnQueue(TURN_TIMEOUT_MS);

interface IReadLimits {
  /** A sheet with more filled rows is counted, and its cells stay in the reader. */
  maxFilledRows: number;
  timeoutMs?: number;
  memoryLimitBytes?: number;
}

const runReader = (
  bytes: Buffer,
  entries: readonly IZipEntry[],
  { maxFilledRows, timeoutMs = TIMEOUT_MS, memoryLimitBytes = MEMORY_LIMIT_BYTES }: IReadLimits,
): Promise<TWorkbookReading> =>
  new Promise((resolve, reject) => {
    const reader = fork(READER_PATH, [], {
      // Else it gets those of the process, with its keys, beside the bytes of a stranger. A day
      // written as text in the file is one of UTC here, as every other.
      env: { TZ: 'UTC' },
      execArgv: [`--max-old-space-size=${memoryLimitBytes / BYTES_PER_MB}`],
      serialization: 'advanced',
      // What the library says of a file goes nowhere: the log is not for it.
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      timeout: timeoutMs,
      killSignal: 'SIGKILL',
    });
    let reading: TWorkbookReading | null = null;
    reader.once('message', (answer: TWorkbookReading) => {
      reading = answer;
    });
    reader.once('error', reject);
    // After every message, and when the process is gone.
    reader.once('close', (code, signal) => {
      if (reading) {
        resolve(reading);
      } else if (signal) {
        // Killed at the end of its time, or ended by Node when out of memory.
        resolve({ sheets: null, refusal: 'TOO_HEAVY' });
      } else {
        reject(new Error(`The workbook reader ended without an answer, code ${code}`));
      }
    });
    // It may be gone before it has read them all: `close` says why.
    reader.send({ bytes, entries, maxFilledRows, memoryLimitBytes }, () => undefined);
  });

/**
 * The sheets of an .xlsx file, read in a process of its own: a file made to hang or to swell ends
 * with that process, and requests go on meanwhile. A thread is not enough, as Node ends the whole
 * process when one of its threads runs out of memory too fast. Rejects when the reader itself is
 * broken, which says nothing of the file, and with `TurnTimeoutError`.
 */
export const readWorkbook = async (
  bytes: Buffer,
  limits: IReadLimits,
): Promise<TWorkbookReading> => {
  const entries = readZipEntries(bytes);
  return entries === null
    ? { sheets: null, refusal: 'UNREADABLE' }
    : turns.run(() => runReader(bytes, entries, limits));
};
