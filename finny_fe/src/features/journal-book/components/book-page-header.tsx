import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useSessionQuery } from '@/features/auth';
import { ACCOUNTING_PATH } from '@/features/journal';
import { Badge, cn } from '@mindra-ui';

import styles from './book-page-header.module.css';

import type { ReactNode } from 'react';

interface IBookPageHeaderProps {
  title: string;
  /** The last crumb: the page of "Kế toán" the screen belongs to. Left out: "Sổ sách". */
  section?: string;
  /** The form of Thông tư 99 the book follows, such as `S03a-DN`: a mark next to the title. */
  formCode?: string;
  /** Said after the company on the line under the title, such as "kỳ 01/2027". */
  scope?: string;
  /** The buttons at the end of the title row. */
  actions?: ReactNode;
}

/**
 * The top of every book of the "Kế toán" group (Figma 738:45410): the way back to the landing page,
 * the title with the form the book follows, and the company the figures are of. The page stacks it
 * with what comes next, a space of `--mindra-space-4` apart.
 */
export const BookPageHeader = ({
  title,
  section,
  formCode,
  scope,
  actions,
}: IBookPageHeaderProps) => {
  const { t } = useTranslation('journalBook');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  return (
    <header className={styles.header}>
      <nav
        aria-label={t('header.breadcrumb')}
        className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
      >
        <Link className={cn(styles.crumb, styles.back)} to={ACCOUNTING_PATH}>
          {t('header.accounting')}
        </Link>
        <span aria-current="page" className={styles.crumb}>
          {section ?? t('header.books')}
        </span>
      </nav>
      <div className={styles.titleRow}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{title}</h1>
        {formCode ? <Badge variant="outline">{t('header.form', { code: formCode })}</Badge> : null}
        {actions ? <div className={styles.actions}>{actions}</div> : null}
      </div>
      <p className={cn(styles.company, 'mindra-text-sm-regular')}>
        {scope ? t('header.companyScope', { company, scope }) : t('header.company', { company })}
      </p>
    </header>
  );
};
