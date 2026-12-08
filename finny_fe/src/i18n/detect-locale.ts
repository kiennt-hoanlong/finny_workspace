import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE } from './config';

import type { TLocale } from './config';

const readSavedLocale = (): string | undefined =>
  document.cookie
    .split('; ')
    .find((pair) => pair.startsWith(`${LOCALE_COOKIE}=`))
    ?.slice(LOCALE_COOKIE.length + 1);

/** Visitor locale: saved choice (cookie) → browser languages → default. */
export const detectLocale = (): TLocale => {
  const saved = readSavedLocale();
  if (isLocale(saved)) return saved;
  const preferred = navigator.languages
    .map((language) => language.split('-')[0]?.toLowerCase())
    .find(isLocale);
  return preferred ?? DEFAULT_LOCALE;
};
