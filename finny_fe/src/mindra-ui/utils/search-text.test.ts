import { matchesCodeOrName, normalizeSearchText } from './search-text';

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
