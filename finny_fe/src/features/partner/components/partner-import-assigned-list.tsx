import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import styles from './partner-import-assigned-list.module.css';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartnerImportRow } from '@finny/shared';

interface IPartnerImportAssignedListProps {
  rows: IPartnerImportRow[];
  /** The rows of the page left, kept while the page asked for is read. */
  isStale?: boolean;
}

/**
 * "Dòng được tự cấp mã" of design 4.6: rows without a code, and the code the system gave the
 * partner each one created, to copy back into MISA.
 */
export const PartnerImportAssignedList = ({
  rows,
  isStale = false,
}: IPartnerImportAssignedListProps) => {
  const { t } = useTranslation('partner');

  return (
    <PartnerSectionCard isStale={isStale} title={t('import.assigned.title')}>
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
      </ul>
    </PartnerSectionCard>
  );
};
