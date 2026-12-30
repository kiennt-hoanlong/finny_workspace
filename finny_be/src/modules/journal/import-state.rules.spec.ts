import { IImportEntryCounts, isImportUndone } from './import-state.rules';

const NONE: IImportEntryCounts = { drafts: 0, posted: 0, reversed: 0, cancelled: 0 };

describe('isImportUndone (1307-q2)', () => {
  it('is once every entry that was in the books is cancelled and no draft is left', () => {
    expect(isImportUndone({ ...NONE, cancelled: 3 })).toBe(true);
  });

  it.each([
    ['in the books', { posted: 1 }],
    ['left as a draft', { drafts: 1 }],
    ['reversed, which may come back', { reversed: 1 }],
  ])('is not with one %s', (_case, left) => {
    expect(isImportUndone({ ...NONE, cancelled: 2, ...left })).toBe(false);
  });

  it('is not when all of them were reversed, nor when none was ever in the books', () => {
    expect(isImportUndone({ ...NONE, reversed: 3 })).toBe(false);
    expect(isImportUndone(NONE)).toBe(false);
  });
});
