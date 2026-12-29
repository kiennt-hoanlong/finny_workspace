import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { Input } from '@mindra-ui';

import styles from './partner-pager.module.css';

import type { ChangeEvent, KeyboardEvent } from 'react';

interface IPartnerPageBoxProps {
  /** The page on screen. */
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}

/**
 * "Ô số trang" (UC 4.1 step 1): the number of the page on screen. Another one typed goes to its
 * page at Enter, or once the box is left; one past the last page, to the last page. Left empty, it
 * shows the page on screen again.
 */
export const PartnerPageBox = ({ page, pageCount, onPageChange }: IPartnerPageBoxProps) => {
  const { t } = useTranslation('partner');
  /** What was typed, kept until its page comes: `null` once the box follows the list. */
  const [typed, setTyped] = useState<string | null>(null);
  const [shownPage, setShownPage] = useState(page);
  if (page !== shownPage) {
    setShownPage(page);
    setTyped(null);
  }

  const goToTyped = (): void => {
    const asked = typed ? Math.min(Math.max(Number(typed), 1), pageCount) : page;
    setTyped(asked === page ? null : String(asked));
    if (asked !== page) onPageChange(asked);
  };
  const handleChange = (event: ChangeEvent<HTMLInputElement>): void =>
    setTyped(event.target.value.replace(/\D/g, ''));
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') goToTyped();
  };

  return (
    <Input
      aria-label={t('list.pager.number')}
      autoComplete="off"
      className={styles.number}
      inputMode="numeric"
      onBlur={goToTyped}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      value={typed ?? String(page)}
    />
  );
};
