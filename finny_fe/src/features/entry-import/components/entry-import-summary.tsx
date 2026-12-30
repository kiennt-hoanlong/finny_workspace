import { EEntryImportStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { cn, formatVnNumber } from '@mindra-ui';

import { countOf, formatImportMonths } from '../format';
import { useCanReadFile } from '../use-can-read-file';
import { useEntryImportFileDownload } from '../use-entry-import-file-download';
import styles from './entry-import-summary.module.css';

import type { IEntryImportDetail } from '@finny/shared';
import type { TFunction } from 'i18next';

/** "đã nhập 14 chứng từ, bỏ qua 2 chứng từ"; none left out, only the first half. */
const composeCounts = (
  { documentCount, skipped }: IEntryImportDetail,
  t: TFunction<'entryImport'>,
): string => {
  const taken = t('detail.taken', countOf(documentCount - skipped.length));
  if (skipped.length === 0) return taken;
  const leftOut = t('detail.leftOut', countOf(skipped.length));
  return t('detail.takenAndLeftOut', { taken, leftOut });
};

/**
 * Posted in part, it says how much is left. With none of them in the books any more, as each was
 * cancelled by itself, it has no number to give and says the status alone (1307-q2).
 */
const composeStatus = (
  { status, postedCount, draftCount }: IEntryImportDetail,
  t: TFunction<'entryImport'>,
): string =>
  status === EEntryImportStatus.PartlyPosted && postedCount > 0
    ? t('detail.partlyPosted', {
        posted: formatVnNumber(postedCount, 0),
        draft: formatVnNumber(draftCount, 0),
      })
    : t(`status.${status}`);

/** Who cancelled the import, when and why. */
const composeCancellation = (
  { cancelledBy, cancelledAt, cancelReason }: IEntryImportDetail,
  t: TFunction<'entryImport'>,
): string[] => {
  if (!cancelledBy || !cancelledAt) return [];
  const time = formatVnDateTime(new Date(cancelledAt));
  const cancelled = t('detail.cancelledBy', { name: cancelledBy.name, time });
  return cancelReason
    ? [cancelled, t('detail.cancelReason', { reason: cancelReason })]
    : [cancelled];
};

/**
 * The lines under the title (design 4.17): "so-nhat-ky-chung-07-2025.xlsx · Kỳ 07/2025 · đã nhập 2
 * chứng từ · Nháp", in one way whatever the status. The file name saves the file again, for who may
 * take a file in or post one; anyone else reads it as text.
 */
export const EntryImportSummary = ({ detail }: { detail: IEntryImportDetail }) => {
  const { t } = useTranslation('entryImport');
  const canReadFile = useCanReadFile();
  const file = useEntryImportFileDownload(detail);
  const months = formatImportMonths(detail);

  return (
    <div className={cn(styles.summary, 'mindra-text-sm-regular')}>
      <p className={styles.line}>
        <span className={styles.part}>
          {canReadFile ? (
            <button
              aria-label={t('detail.downloadFile', { fileName: detail.fileName })}
              className={styles.file}
              disabled={file.isDownloading}
              onClick={file.download}
              type="button"
            >
              {detail.fileName}
            </button>
          ) : (
            detail.fileName
          )}
        </span>
        {months ? <span className={styles.part}>{t('months', { months })}</span> : null}
        <span className={styles.part}>{composeCounts(detail, t)}</span>
        <span className={styles.part}>{composeStatus(detail, t)}</span>
      </p>
      {composeCancellation(detail, t).map((line) => (
        <p key={line} className={styles.line}>
          <span className={styles.part}>{line}</span>
        </p>
      ))}
      {file.errorText ? (
        <p className={styles.error} role="alert">
          {file.errorText}
        </p>
      ) : null}
    </div>
  );
};
