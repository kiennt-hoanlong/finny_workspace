import { createInstance } from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import { LIST_NS_I18N, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE_MINUTES, LOCALES } from './config';
import { RESOURCES } from './resources';

import type { i18n as II18n } from 'i18next';

import type { TLocale } from './config';

/**
 * Synchronously initialised i18next instance with every locale bundled.
 * The detector only persists the choice in a cookie.
 */
export const createI18n = (locale: TLocale): II18n => {
  const instance = createInstance();
  instance
    .use(initReactI18next)
    .use(LanguageDetector)
    .init({
      lng: locale,
      fallbackLng: false,
      supportedLngs: [...LOCALES],
      ns: [...LIST_NS_I18N],
      defaultNS: 'common',
      resources: RESOURCES,
      detection: {
        order: ['cookie'],
        caches: ['cookie'],
        lookupCookie: LOCALE_COOKIE,
        cookieMinutes: LOCALE_COOKIE_MAX_AGE_MINUTES,
        cookieOptions: { path: '/', sameSite: 'lax' },
      },
      interpolation: { escapeValue: false },
      initAsync: false,
    });
  return instance;
};
