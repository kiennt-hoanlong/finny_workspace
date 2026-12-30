import { EEntryImportStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { EntryImportBreadcrumb } from './entry-import-breadcrumb';
import styles from './entry-import-header.module.css';
import { EntryImportSummary } from './entry-import-summary';

import type { IEntryImportDetail } from '@finny/shared';

/** What the title says its entries are: drafts, until none is left to post. */
const TITLE_CONTEXTS: Record<EEntryImportStatus, 'draft' | 'posted'> = {
  [EEntryImportStatus.Draft]: 'draft',
  [EEntryImportStatus.PartlyPosted]: 'draft',
  [EEntryImportStatus.Posted]: 'posted',
  [EEntryImportStatus.Cancelled]: 'posted',
};

/**
 * The top of the page of one import (design 4.17 bước 4): the breadcrumb, "so-nhat-ky-chung.xlsx —
 * bút toán Nháp", then the file, its months, how many documents went in and where the import
 * stands. An import with no entry of its own is named by its file alone.
 */
export const EntryImportHeader = ({ detail }: { detail: IEntryImportDetail }) => {
  const { t } = useTranslation('entryImport');
  const { fileName, status, entryCount } = detail;

  return (
    <>
      <EntryImportBreadcrumb current={fileName} />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>
          {entryCount === 0
            ? fileName
            : t('detail.title', { fileName, context: TITLE_CONTEXTS[status] })}
        </h1>
      </header>
      <EntryImportSummary detail={detail} />
    </>
  );
};
