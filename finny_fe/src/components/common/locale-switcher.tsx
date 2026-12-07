import { useTranslation } from 'react-i18next';

import { LOCALES, useLocale } from '@/i18n';
import { Button } from '@mindra-ui';

import styles from './locale-switcher.module.css';

/** Switches language in place (no URL change); the detector persists it and LocaleSync updates <html lang>. */
export const LocaleSwitcher = () => {
  const { t } = useTranslation('common');
  const { locale, changeLocale, isChanging } = useLocale();

  return (
    <div aria-label={t('language')} className={styles.group} role="group">
      {LOCALES.map((option) => (
        <Button
          key={option}
          aria-pressed={option === locale}
          className={styles.option}
          disabled={isChanging}
          onClick={() => changeLocale(option)}
          size="sm"
          variant={option === locale ? 'secondary' : 'ghost'}
        >
          {option}
        </Button>
      ))}
    </div>
  );
};
