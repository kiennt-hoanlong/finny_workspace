import { isAlreadySaved, isLeftOut } from './partner-repeats';

describe('What a save sent again finds done (FIN-03 mục 6)', () => {
  const current = { name: 'An Phát', phone: null as string | null, creditDays: 0 };

  it.each([
    [{ name: 'An Phát', phone: null }, true],
    [{ phone: undefined, creditDays: 0 }, true],
    [{}, true],
    [{ name: 'An Phát', phone: '' }, false],
    [{ creditDays: 30 }, false],
  ])('%j is saved already: %s', (changes, expected) => {
    expect(isAlreadySaved(current, changes)).toBe(expected);
  });

  it('tells a flag sent alone from a form', () => {
    expect(isLeftOut({ name: undefined, phone: undefined })).toBe(true);
    expect(isLeftOut({ name: undefined, phone: null })).toBe(false);
  });
});
