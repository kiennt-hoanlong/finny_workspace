import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { entryImportPath } from '@/features/journal';
import { formatVnDateTime } from '@/lib';
import { cn } from '@mindra-ui';

import { countOf, formatImportMonths } from '../format';
import styles from './entry-import-cards.module.css';
import { EntryImportStatusBadge } from './entry-import-status-badge';

import type { IEntryImport } from '@finny/shared';

interface IEntryImportCardsProps {
  imports: IEntryImport[];
  className?: string;
}

/**
 * "Các lần nhập" on a phone, which design 4.17 does not draw: one item an import, with what the
 * columns of the grid hold in two lines and the status at the right. An item opens its import.
 */
export const EntryImportCards = ({ imports, className }: IEntryImportCardsProps) => {
  const { t } = useTranslation('entryImport');

  return (
    <ul className={cn(styles.list, className)}>
      {imports.map((item) => {
        const summary = [
          formatImportMonths(item),
          item.createdBy.name,
          formatVnDateTime(new Date(item.createdAt)),
          t('entries', countOf(item.entryCount)),
        ];
        return (
          <li key={item.id}>
            <Link className={styles.item} to={entryImportPath(item.id)}>
              <span className={styles.text}>
                <span className={cn(styles.title, 'mindra-text-sm-medium')}>{item.fileName}</span>
                <span className={cn(styles.summary, 'mindra-text-xs-regular')}>
                  {summary.filter(Boolean).join(' · ')}
                </span>
              </span>
              <EntryImportStatusBadge status={item.status} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
};
