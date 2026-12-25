import { Worker } from 'node:worker_threads';
import {
  BLANK_PDF,
  composeInflatingPdf,
  composePdf,
  OPEN_PASSWORD_PDF,
  OWNER_PASSWORD_PDF,
} from '../../test/support/documents';
import { LONGEST_PROBE_MS, probePdf } from './pdf-probe';

jest.mock('node:worker_threads', () => {
  const actual = jest.requireActual<typeof import('node:worker_threads')>('node:worker_threads');
  return {
    ...actual,
    Worker: jest.fn((...args: ConstructorParameters<typeof Worker>) => new actual.Worker(...args)),
  };
});

const MB = 1024 * 1024;

/** What the frontend server waits for the backend, unless told otherwise (its server/env.ts). */
const FRONTEND_SERVER_WAIT_MS = 15_000;

/**
 * Packing the 700 MB takes seconds on a busy machine, before the 4 seconds the probe may take: more
 * together than the 5 seconds Jest gives a test.
 */
const SWELLING_TEST_MS = 30_000;

describe('probePdf', () => {
  it('leaves the frontend server the time to receive and keep the file', () => {
    expect(LONGEST_PROBE_MS).toBeLessThanOrEqual(FRONTEND_SERVER_WAIT_MS * 0.6);
  });

  it('gives the thread none of the settings of the process, its keys above all', async () => {
    await probePdf(BLANK_PDF);

    expect(Worker).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({ env: {} }),
    );
  });

  it('E88, E89 opens a blank page, and one only its owner may change or print', async () => {
    expect(await probePdf(BLANK_PDF)).toBe('OPENED');
    expect(await probePdf(OWNER_PASSWORD_PDF)).toBe('OPENED');
  });

  it('R54 refuses one that asks for a password', async () => {
    expect(await probePdf(OPEN_PASSWORD_PDF)).toBe('REFUSED');
  });

  it('refuses one without a page', async () => {
    expect(await probePdf(Buffer.from('%PDF-1.7\nstartxref\n0\n%%EOF'))).toBe('REFUSED');
  });

  it('opens 20 MB while everything else goes on', async () => {
    const large = composePdf([`<< /X (${'a'.repeat(20 * MB - 1_000)}) >>`]);
    let longest = 0;
    let last = Date.now();
    const ticking = setInterval(() => {
      longest = Math.max(longest, Date.now() - last);
      last = Date.now();
    }, 10);

    expect(await probePdf(large)).toBe('OPENED');

    clearInterval(ticking);
    expect(longest).toBeLessThan(500);
  });

  it(
    'stops one made to swell before it takes the memory of the process',
    async () => {
      const swelling = composeInflatingPdf(700);
      expect(swelling.length).toBeLessThan(MB);
      const before = process.memoryUsage().rss;

      expect(await probePdf(swelling, { memoryLimitBytes: 64 * MB })).toBe('TOO_HEAVY');

      expect(process.memoryUsage().rss - before).toBeLessThan(400 * MB);
    },
    SWELLING_TEST_MS,
  );

  it('stops one that takes too long, and opens the next', async () => {
    const [late, next] = await Promise.all([
      probePdf(BLANK_PDF, { timeoutMs: 1 }),
      probePdf(BLANK_PDF),
    ]);

    expect([late, next]).toEqual(['TOO_HEAVY', 'OPENED']);
  });
});
