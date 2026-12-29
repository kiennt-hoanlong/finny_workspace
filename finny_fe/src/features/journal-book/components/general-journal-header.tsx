import { useTranslation } from 'react-i18next';

import { JOURNAL_FORM } from '../config';
import { BookPageHeader } from './book-page-header';

import type { ReactNode } from 'react';

/**
 * The head of "Sổ Nhật ký chung", which the tab "Bút toán nháp và đã hủy" keeps (Figma 738:45410,
 * 1475:254875). `actions` are the buttons at the end of the title row.
 */
export const GeneralJournalHeader = ({ actions }: { actions?: ReactNode }) => {
  const { t } = useTranslation('journalBook');
  return <BookPageHeader actions={actions} formCode={JOURNAL_FORM} title={t('journal.title')} />;
};
