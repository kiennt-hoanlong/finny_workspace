import {
  BLANK_PDF,
  composeInflatingPdf,
  composePdf,
  OPEN_PASSWORD_PDF,
  OWNER_PASSWORD_PDF,
} from '../../test/support/documents';
import { probePdf } from './pdf-probe';

const MB = 1024 * 1024;

describe('probePdf', () => {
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

  it('stops one made to swell before it takes the memory of the process', async () => {
    const swelling = composeInflatingPdf(700);
    expect(swelling.length).toBeLessThan(MB);
    const before = process.memoryUsage().rss;

    expect(await probePdf(swelling, { memoryLimitBytes: 64 * MB })).toBe('TOO_HEAVY');

    expect(process.memoryUsage().rss - before).toBeLessThan(400 * MB);
  });

  it('stops one that takes too long, and opens the next', async () => {
    const [late, next] = await Promise.all([
      probePdf(BLANK_PDF, { timeoutMs: 1 }),
      probePdf(BLANK_PDF),
    ]);

    expect([late, next]).toEqual(['TOO_HEAVY', 'OPENED']);
  });
});
