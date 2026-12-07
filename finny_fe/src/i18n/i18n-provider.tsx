import { useState } from 'react';

import { I18nextProvider } from 'react-i18next';

import { createI18n } from './create-i18n';

import type { ReactNode } from 'react';

import type { TLocale } from './config';

interface II18nProviderProps {
  locale: TLocale;
  children: ReactNode;
}

/** One i18n instance for the whole session. Later switches happen on it (useLocale). */
export const I18nProvider = ({ locale, children }: II18nProviderProps) => {
  const [i18n] = useState(() => createI18n(locale));
  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
};
