import { useEffect } from 'react';

import { useTranslation } from 'react-i18next';

/** Keeps <html lang> in step with the UI language. The language detector persists the cookie. */
export const LocaleSync = () => {
  const { i18n } = useTranslation();

  useEffect(() => {
    const setDocumentLanguage = (language: string): void => {
      document.documentElement.lang = language;
    };

    setDocumentLanguage(i18n.language);
    i18n.on('languageChanged', setDocumentLanguage);
    return () => i18n.off('languageChanged', setDocumentLanguage);
  }, [i18n]);

  return null;
};
