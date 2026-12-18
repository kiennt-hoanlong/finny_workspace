import { mergeContraAccountTexts, monthOf, readRangeAsk } from './general-journal.rules';

describe('readRangeAsk (catalogue 4.1)', () => {
  it('takes a period, a range of days, or neither for the current period', () => {
    expect(readRangeAsk({ periodId: 'p' })).toEqual({ kind: 'period', periodId: 'p' });
    expect(readRangeAsk({ from: '2027-01-01', to: '2027-01-31' })).toEqual({
      kind: 'days',
      range: { from: '2027-01-01', to: '2027-01-31' },
    });
    expect(readRangeAsk({ from: '2027-01-05', to: '2027-01-05' }).kind).toBe('days');
    expect(readRangeAsk({})).toEqual({ kind: 'current' });
  });

  it('refuses both at once, half a range and a range backwards', () => {
    expect(readRangeAsk({ periodId: 'p', from: '2027-01-01' }).kind).toBe('invalid');
    expect(readRangeAsk({ from: '2027-01-01' }).kind).toBe('invalid');
    expect(readRangeAsk({ to: '2027-01-01' }).kind).toBe('invalid');
    expect(readRangeAsk({ from: '2027-02-01', to: '2027-01-31' }).kind).toBe('invalid');
  });
});

describe('monthOf', () => {
  it('gives the first and the last day of the month, February of a leap year too', () => {
    expect(monthOf('2027-01-15')).toEqual({ from: '2027-01-01', to: '2027-01-31' });
    expect(monthOf('2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(monthOf('2027-12-31')).toEqual({ from: '2027-12-01', to: '2027-12-31' });
  });
});

describe('mergeContraAccountTexts', () => {
  it('lists the accounts of every line once and in order, as the masking does', () => {
    expect(mergeContraAccountTexts(['6421', '1121, 6421', ''])).toBe('1121, 6421');
    expect(mergeContraAccountTexts(['331'])).toBe('331');
    expect(mergeContraAccountTexts([])).toBe('');
  });
});
