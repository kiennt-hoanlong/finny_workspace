import { diffFields } from './diff-fields';

describe('diffFields', () => {
  it('keeps only the fields of `after` that changed, with both values', () => {
    expect(diffFields({ name: 'A', year: 2025, other: 1 }, { name: 'B', year: 2025 })).toEqual({
      before: { name: 'A' },
      after: { name: 'B' },
    });
  });
});
