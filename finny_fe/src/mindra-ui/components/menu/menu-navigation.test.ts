import { getWrappedIndex } from './menu-navigation';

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
