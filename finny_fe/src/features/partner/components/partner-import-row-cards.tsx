import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatPartnerImportReason, formatPartnerImportRowTitle } from '../import-format';
import { PartnerImportResultBadge } from './partner-import-badges';
import styles from './partner-import-row-cards.module.css';

import type { IPartnerImportRow } from '@finny/shared';

interface IPartnerImportRowCardsProps {
  rows: IPartnerImportRow[];
  className?: string;
}

/** Rows of an import that were not written, on a phone (design 4.6, Mobile). */
export const PartnerImportRowCards = ({ rows, className }: IPartnerImportRowCardsProps) => {
  const { t } = useTranslation('partner');

  return (
    <ul className={cn(styles.list, className)}>
      {rows.map((row) => (
        <li key={row.id} className={styles.item}>
          <div className={styles.text}>
            <p className={cn(styles.title, 'mindra-text-sm-medium')}>
              {formatPartnerImportRowTitle(row, t)}
            </p>
            <p className={cn(styles.reason, 'mindra-text-xs-regular')}>
              {formatPartnerImportReason(row, t)}
            </p>
          </div>
          {row.result ? <PartnerImportResultBadge result={row.result} /> : null}
        </li>
      ))}
    </ul>
  );
};
