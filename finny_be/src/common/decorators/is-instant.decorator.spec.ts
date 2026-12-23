import { validateSync } from 'class-validator';
import { IsInstant } from './is-instant.decorator';

class Sent {
  @IsInstant()
  at: unknown;
}

const isAccepted = (at: unknown): boolean =>
  validateSync(Object.assign(new Sent(), { at })).length === 0;

describe('IsInstant', () => {
  it.each(['2027-01-12T03:05:00.000Z', '2027-01-12T10:05:00+07:00'])('takes %s', (value) => {
    expect(isAccepted(value)).toBe(true);
  });

  // ISO 8601 all of them, but no instant: `new Date` gives an invalid date, or a guess.
  it.each([
    '2026-W52-1',
    '2026-357',
    '2026-12-23',
    '2026-12-23T25:00:00Z',
    '2026-02-30T00:00:00Z',
    '2026-12-23T00:00:60Z',
    'hôm qua',
    '',
    null,
    undefined,
    1,
  ])('refuses %j', (value) => {
    expect(isAccepted(value)).toBe(false);
  });
});
