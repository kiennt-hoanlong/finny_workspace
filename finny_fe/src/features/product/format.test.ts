import { formatPrice } from './format';

describe('formatPrice', () => {
  it('writes the price the way the locale does', () => {
    expect(formatPrice(1234.5, 'en')).toBe('$1,234.50');
    // Vietnamese puts the amount first and uses a comma for decimals.
    expect(formatPrice(1234.5, 'vi')).toMatch(/^1\.234,50\s/);
  });
});
