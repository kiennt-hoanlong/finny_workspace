import { useState } from 'react';

import styles from './sections.module.css';

type TTheme = 'light' | 'dark';

const getPageTheme = (): TTheme =>
  document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

/** Flips `data-theme` on <html>, which switches every semantic color of the page. */
export const ThemeToggle = () => {
  const [theme, setTheme] = useState(getPageTheme);

  const handleClick = () => {
    const next: TTheme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    setTheme(next);
  };

  return (
    <button
      aria-pressed={theme === 'dark'}
      className={styles.themeToggle}
      onClick={handleClick}
      type="button"
    >
      Dark theme
    </button>
  );
};
