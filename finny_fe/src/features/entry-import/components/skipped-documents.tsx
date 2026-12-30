import { useMemo } from 'react';

import { sumDong } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import {
  Button,
  cn,
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { countOf } from '../format';
import { composeSkippedSentences } from '../sentences';
import { useCanReadFile } from '../use-can-read-file';
import { useErrorFileDownload } from '../use-error-file-download';
import { usePagedList } from '../use-paged-list';
import { EntrySectionCard } from './entry-section-card';
import styles from './skipped-documents.module.css';

import type { IEntryImportSkippedDocument } from '@finny/shared';

import type { TErrorFileSource } from '../types';

const COLUMN_COUNT = 3;

interface ISkippedDocumentsProps {
  documents: readonly IEntryImportSkippedDocument[];
  /** What "Tải tệp lỗi" makes its file of. */
  source: TErrorFileSource;
  /** Adds what the documents come to, to hold the totals of the import against the file. */
  hasTotal?: boolean;
  isStale?: boolean;
}

/** "Tổng tiền của chứng từ bị bỏ qua": without those with an amount that cannot be read. */
const SkippedTotal = ({ documents }: Pick<ISkippedDocumentsProps, 'documents'>) => {
  const { t } = useTranslation('entryImport');
  const amounts = documents.flatMap(({ totalAmount }) => totalAmount ?? []);
  const total = formatVnNumber(sumDong(amounts), 0);
  const unread = documents.length - amounts.length;
  const text =
    unread === 0
      ? t('skipped.total', { total })
      : t('skipped.totalOfSome', { count: unread, total, unread: formatVnNumber(unread, 0) });

  return (
    <GridFoot>
      <GridRow>
        <GridCell colSpan={COLUMN_COUNT}>{text}</GridCell>
      </GridRow>
    </GridFoot>
  );
};

/**
 * "Chứng từ bị bỏ qua" (design 4.17, "mọi chứng từ bị bỏ qua"; UC 4.17 bước 3 and 2j): every row of
 * a document left out and why, 50 a page, and "Tải tệp lỗi" for who may read the file. Both the
 * check of a file and the page of an import show it.
 */
export const SkippedDocuments = ({
  documents,
  source,
  hasTotal = false,
  isStale = false,
}: ISkippedDocumentsProps) => {
  const { t } = useTranslation('entryImport');
  const canReadFile = useCanReadFile();
  const errorFile = useErrorFileDownload();
  const sentences = useMemo(() => composeSkippedSentences(documents, t), [documents, t]);
  const { items, meta, setPage } = usePagedList(sentences);

  const handleDownload = (): void => {
    void errorFile.download(source);
  };

  return (
    <>
      <EntrySectionCard
        isStale={isStale}
        note={t('documents', countOf(documents.length))}
        title={t('skipped.title')}
        action={
          canReadFile ? (
            <Button
              disabled={errorFile.isDownloading || isStale}
              onClick={handleDownload}
              size="sm"
              variant="outline"
            >
              {t('skipped.download')}
            </Button>
          ) : null
        }
      >
        {errorFile.errorText ? (
          <p className={cn(styles.error, 'mindra-text-sm-regular')} role="alert">
            {errorFile.errorText}
          </p>
        ) : null}
        <DataGrid className={styles.grid}>
          <GridHead>
            <GridRow>
              <GridHeaderCell className={styles.number}>
                {t('skipped.column.documentNumber')}
              </GridHeaderCell>
              <GridHeaderCell className={styles.row}>{t('skipped.column.row')}</GridHeaderCell>
              <GridHeaderCell>{t('skipped.column.reason')}</GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {items.map(({ documentNumber, rowNo, text }) => (
              <GridRow key={text}>
                <GridCell>{documentNumber}</GridCell>
                <GridCell>{rowNo}</GridCell>
                <GridCell>{text}</GridCell>
              </GridRow>
            ))}
          </GridBody>
          {hasTotal ? <SkippedTotal documents={documents} /> : null}
        </DataGrid>
      </EntrySectionCard>
      {meta.totalPages > 1 ? <BookPager meta={meta} onPageChange={setPage} /> : null}
    </>
  );
};
