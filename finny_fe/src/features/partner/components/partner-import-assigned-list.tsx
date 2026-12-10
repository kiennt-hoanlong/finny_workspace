import { useTranslation } from 'react-i18next';

import { cn, formatVnNumber } from '@mindra-ui';

import styles from './partner-import-assigned-list.module.css';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartnerImportRow } from '@finny/shared';

interface IPartnerImportAssignedListProps {
  rows: IPartnerImportRow[];
  /** Rows given a code that are not listed: the list stops at one page. */
  more?: number;
}

/**
 * "Dòng được tự cấp mã" of design 4.6: rows without a code, and the code the system gave the
 * partner each one created, to copy back into MISA.
 */
export const PartnerImportAssignedList = ({ rows, more = 0 }: IPartnerImportAssignedListProps) => {
  const { t } = useTranslation('partner');

  return (
    <PartnerSectionCard title={t('import.assigned.title')}>
      <ul className={cn(styles.list, 'mindra-text-sm-regular')}>
        {rows.map((row) => (
          <li key={row.id}>
            {t('import.assigned.item', {
              row: row.rowNumber,
              name: row.partner?.name ?? row.cells.name,
              code: row.partner?.code,
            })}
          </li>
        ))}
        {more > 0 ? (
          <li className={styles.more}>
            {t('import.assigned.more', { count: more, total: formatVnNumber(more, 0) })}
          </li>
        ) : null}
      </ul>
    </PartnerSectionCard>
  );
};
