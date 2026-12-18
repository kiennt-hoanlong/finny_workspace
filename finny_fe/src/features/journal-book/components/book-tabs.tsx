import { useTranslation } from 'react-i18next';
import { NavLink, useLocation, useNavigate } from 'react-router';

import {
  GENERAL_LEDGER_PATH,
  JOURNAL_DRAFTS_PATH,
  JOURNAL_PATH,
  SUB_LEDGER_PATH,
} from '@/features/journal';
import { BREAKPOINT_QUERIES, cn, Select, SelectOption, useMediaQuery } from '@mindra-ui';

import styles from './book-tabs.module.css';

import type { ChangeEvent } from 'react';

/** The four books of "Sổ sách", in the order of the design. Each is a page of its own. */
const BOOK_TABS = [
  { id: 'journal', path: JOURNAL_PATH },
  { id: 'generalLedger', path: GENERAL_LEDGER_PATH },
  { id: 'subLedger', path: SUB_LEDGER_PATH },
  { id: 'drafts', path: JOURNAL_DRAFTS_PATH },
] as const;

/**
 * The tab bar of "Sổ sách" (Figma 738:45410), on each of its four pages: links, the page on screen
 * underlined. A phone, too narrow for the four of them, picks the book in a select. A book opens
 * with its own filters: nothing of the address is carried from one tab to the next.
 */
export const BookTabs = () => {
  const { t } = useTranslation('journalBook');
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isWide = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  const current = BOOK_TABS.find(({ path }) => path === pathname);

  const handleChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    void navigate(event.target.value);
  };

  if (!isWide) {
    return (
      <Select
        aria-label={t('tabs.label')}
        className={styles.select}
        onChange={handleChange}
        value={current?.path ?? ''}
      >
        {BOOK_TABS.map(({ id, path }) => (
          <SelectOption key={id} value={path}>
            {t(`tabs.${id}`)}
          </SelectOption>
        ))}
      </Select>
    );
  }
  return (
    <nav aria-label={t('tabs.label')} className={styles.tabs}>
      {BOOK_TABS.map(({ id, path }) => (
        // `end`: the drafts live under the path of the journal, and are not the journal.
        <NavLink
          key={id}
          end
          className={({ isActive }) => cn(styles.tab, isActive && styles.active)}
          to={path}
        >
          {t(`tabs.${id}`)}
        </NavLink>
      ))}
    </nav>
  );
};
