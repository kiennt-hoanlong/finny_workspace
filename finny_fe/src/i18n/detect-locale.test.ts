import { detectLocale } from './detect-locale';

const setBrowserLanguages = (...languages: string[]) =>
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);

describe('detectLocale', () => {
  afterEach(() => {
    document.cookie = 'NEXT_LOCALE=; Max-Age=0; Path=/';
    vi.restoreAllMocks();
  });

  it('prefers the saved cookie', () => {
    document.cookie = 'NEXT_LOCALE=en; Path=/';
    setBrowserLanguages('vi-VN');
    expect(detectLocale()).toBe('en');
  });

  it('uses the first supported browser language', () => {
    setBrowserLanguages('fr-FR', 'en-US');
    expect(detectLocale()).toBe('en');
  });

  it('ignores an unsupported cookie and uses the default locale last', () => {
    document.cookie = 'NEXT_LOCALE=fr; Path=/';
    setBrowserLanguages('fr-FR');
    expect(detectLocale()).toBe('vi');
  });
});
