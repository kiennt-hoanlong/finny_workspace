import { createI18n } from '@/i18n';

import { formatVnd } from './format-money';

describe('formatVnd', () => {
  it('writes whole dong with dots between the thousands, then the sign, as design 4.9 does', () => {
    const t = createI18n('vi').getFixedT('vi', 'common');

    expect(formatVnd(44_000_000, t)).toBe('44.000.000 đ');
    expect(formatVnd(0, t)).toBe('0 đ');
  });

  it('writes the amount the same way in English, read through the t of any namespace', () => {
    const t = createI18n('en').getFixedT('en', 'partner');

    expect(formatVnd(15_000_000, t)).toBe('15.000.000 đ');
  });
});
