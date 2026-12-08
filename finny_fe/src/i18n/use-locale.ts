import { useTransition } from 'react';

import { useTranslation } from 'react-i18next';

import { DEFAULT_LOCALE, isLocale } from './config';

import type { TLocale } from './config';

/** Current locale + a switcher. Side effects of a switch live in <LocaleSync>. */
export const useLocale = (): {
  locale: TLocale;
  changeLocale: (next: TLocale) => void;
  isChanging: boolean;
} => {
  const { i18n } = useTranslation();
  const [isChanging, startTransition] = useTransition();
  const locale = isLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE;

  const changeLocale = (next: TLocale): void => {
    if (next === locale) return;
    startTransition(async () => {
      await i18n.changeLanguage(next);
    });
  };

  return { locale, changeLocale, isChanging };
};
