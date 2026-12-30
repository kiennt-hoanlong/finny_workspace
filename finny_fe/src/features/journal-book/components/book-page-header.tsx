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
  /** Where the last crumb leads, when it names the page that holds what the screen shows. */
  sectionPath?: string;
  /** The form of Thông tư 99 the book follows, such as `S03a-DN`: a mark next to the title. */
  formCode?: string;
  /** Said after the company on the line under the title, such as "kỳ 01/2027". */
  scope?: string;
  /** Marks after the title, such as the status of an entry. */
  badges?: ReactNode;
  /** Replaces the line under the title, which otherwise names the company. */
  subtitle?: string;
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
  sectionPath,
  formCode,
  scope,
  badges,
  subtitle,
  actions,
}: IBookPageHeaderProps) => {
  const { t } = useTranslation('journalBook');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const crumb = section ?? t('header.books');
  const companyLine = scope
    ? t('header.companyScope', { company, scope })
    : t('header.company', { company });

  return (
    <header className={styles.header}>
      <nav
        aria-label={t('header.breadcrumb')}
        className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
      >
        <Link className={cn(styles.crumb, styles.link, styles.back)} to={ACCOUNTING_PATH}>
          {t('header.accounting')}
        </Link>
        {sectionPath ? (
          <Link className={cn(styles.crumb, styles.link)} to={sectionPath}>
            {crumb}
          </Link>
        ) : (
          <span aria-current="page" className={styles.crumb}>
            {crumb}
          </span>
        )}
      </nav>
      <div className={styles.titleRow}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')} tabIndex={-1}>
          {title}
        </h1>
        {formCode ? <Badge variant="outline">{t('header.form', { code: formCode })}</Badge> : null}
        {badges}
        {actions ? <div className={styles.actions}>{actions}</div> : null}
      </div>
      <p className={cn(styles.company, 'mindra-text-sm-regular')}>{subtitle ?? companyLine}</p>
    </header>
  );
};
