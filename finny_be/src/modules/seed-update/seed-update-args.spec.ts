import { parseSeedUpdateArgs, SeedUpdateUsageError } from './seed-update-args';

describe('parseSeedUpdateArgs', () => {
  it('only looks by default, with nobody to name', () => {
    expect(parseSeedUpdateArgs([])).toEqual({ runBy: null });
  });

  it('writes under the name given with --apply', () => {
    expect(parseSeedUpdateArgs(['--apply', '--run-by', ' Nguyễn Văn A '])).toEqual({
      runBy: 'Nguyễn Văn A',
    });
  });

  it('does not write because a name alone is given', () => {
    expect(parseSeedUpdateArgs(['--run-by', 'Nguyễn Văn A'])).toEqual({ runBy: null });
  });

  it.each([
    ['R53 --apply without a name', ['--apply']],
    ['a blank name', ['--apply', '--run-by', '  ']],
    ['an option it does not know', ['--aply']],
    ['a word on its own', ['apply']],
  ])('refuses %s and says how to run it', (_case, args) => {
    expect(() => parseSeedUpdateArgs(args)).toThrow(SeedUpdateUsageError);
    expect(() => parseSeedUpdateArgs(args)).toThrow(/Cách dùng:/);
  });
});
