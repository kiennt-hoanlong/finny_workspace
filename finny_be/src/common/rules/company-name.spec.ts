import { displayCompanyName } from './company-name';

describe('displayCompanyName', () => {
  it('names a company by its short name, by its name when it has none', () => {
    expect(displayCompanyName({ name: 'Công ty TNHH Mindra', shortName: 'Mindra' })).toBe('Mindra');
    expect(displayCompanyName({ name: 'Công ty X', shortName: null })).toBe('Công ty X');
  });
});
