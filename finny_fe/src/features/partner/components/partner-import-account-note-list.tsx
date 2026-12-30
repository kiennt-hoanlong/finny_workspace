import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatPartnerImportAccountNote } from '../import-format';
import styles from './partner-import-account-note-list.module.css';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartnerImportRow } from '@finny/shared';

interface IPartnerImportAccountNoteListProps {
  rows: IPartnerImportRow[];
  /** The rows of the page left, kept while the page asked for is read. */
  isStale?: boolean;
}

/**
 * "Dòng chưa thêm được tài khoản ngân hàng" (UC 4.6 step 5, QT-28 d): the partners an import added
 * without the bank account of their row, each with what was wrong with it. The design does not draw
 * this card: it looks like "Dòng được tự cấp mã", the list above it.
 */
export const PartnerImportAccountNoteList = ({
  rows,
  isStale = false,
}: IPartnerImportAccountNoteListProps) => {
  const { t } = useTranslation('partner');

  return (
    <PartnerSectionCard isStale={isStale} title={t('import.accountNotes.title')}>
      <ul className={cn(styles.list, 'mindra-text-sm-regular')}>
        {rows.map(({ id, rowNumber, partner, cells, accountNote }) => (
          <li key={id}>
            {t('import.accountNotes.item', {
              row: rowNumber,
              code: partner?.code ?? cells.code,
              name: partner?.name ?? cells.name,
              note: accountNote ? formatPartnerImportAccountNote(accountNote, t) : '',
            })}
          </li>
        ))}
      </ul>
    </PartnerSectionCard>
  );
};
