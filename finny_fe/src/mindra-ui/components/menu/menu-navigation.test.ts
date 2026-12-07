import { findTypeaheadIndex, getWrappedIndex } from './menu-navigation';

describe('getWrappedIndex', () => {
  it('moves by one and wraps around both ends', () => {
    expect([getWrappedIndex(0, 1, 3), getWrappedIndex(2, 1, 3), getWrappedIndex(0, -1, 3)]).toEqual(
      [1, 0, 2],
    );
  });

  it('starts from the first or last item when nothing is focused yet', () => {
    expect([getWrappedIndex(-1, 1, 3), getWrappedIndex(-1, -1, 3)]).toEqual([0, 2]);
  });
});

describe('findTypeaheadIndex', () => {
  const LABELS = ['Sửa', 'Sao chép', 'In', 'Xoá'];

  it('jumps to the next item starting with the typed letter, accents ignored', () => {
    expect([findTypeaheadIndex(LABELS, 0, 'x'), findTypeaheadIndex(LABELS, 0, 'X')]).toEqual([
      3, 3,
    ]);
  });

  it('cycles through the items that share the letter', () => {
    expect([findTypeaheadIndex(LABELS, 0, 's'), findTypeaheadIndex(LABELS, 1, 's')]).toEqual([
      1, 0,
    ]);
  });

  it('matches đ when d is typed', () => {
    expect(findTypeaheadIndex(['Mở', 'Đóng'], 0, 'd')).toBe(1);
  });

  it('stays put when no item starts with the letter', () => {
    expect(findTypeaheadIndex(LABELS, 2, 'z')).toBe(2);
  });
});
