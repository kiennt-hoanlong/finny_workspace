import { findTypeaheadIndex, matchesCodeOrName, normalizeSearchText } from './search-text';

describe('search text', () => {
  it('ignores case and Vietnamese accents, including đ', () => {
    expect(normalizeSearchText('Tiền Đặt Cọc')).toBe('tien dat coc');
  });

  it('matches codes by prefix and names anywhere', () => {
    const option = { code: '1111', name: 'Tiền Việt Nam' };
    expect([
      matchesCodeOrName(option, '111'),
      matchesCodeOrName(option, '11 1'),
      matchesCodeOrName(option, '211'),
      matchesCodeOrName(option, 'viet nam'),
      matchesCodeOrName(option, 'tien mat'),
    ]).toEqual([true, false, false, true, false]);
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
