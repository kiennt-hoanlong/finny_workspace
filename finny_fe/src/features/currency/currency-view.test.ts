import { getKeyAfterDelete } from './currency-view';

describe('getKeyAfterDelete (QT-93 b)', () => {
  it('selects the row above, the one below for the first row, none for the only one', () => {
    expect(getKeyAfterDelete(['VND', 'USD', 'EUR'], 'USD')).toBe('VND');
    expect(getKeyAfterDelete(['VND', 'USD'], 'VND')).toBe('USD');
    expect(getKeyAfterDelete(['EUR'], 'EUR')).toBeNull();
  });
});
