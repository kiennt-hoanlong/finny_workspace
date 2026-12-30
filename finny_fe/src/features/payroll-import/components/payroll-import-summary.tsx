import { EAuditModule, EPayrollImportStatus, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { usePermission } from '@/features/access';
import { formatVnDateTime } from '@/lib';
import { cn, formatVnNumber } from '@mindra-ui';

import { getPayrollImportState, PARTLY_POSTED } from '../format';
import { usePayrollImportFileDownload } from '../use-payroll-import-file-download';
import styles from './payroll-import-summary.module.css';

import type { IPayrollImportDetail } from '@finny/shared';
import type { TFunction } from 'i18next';

/** "đã nhập 3 nhân viên, bỏ qua 1 nhân viên"; nobody left out, only the first half. */
const composeCounts = (
  { employeeCount, skippedCount }: IPayrollImportDetail,
  t: TFunction<'payrollImport'>,
): string => {
  const imported = t('detail.imported', {
    count: employeeCount,
    total: formatVnNumber(employeeCount, 0),
  });
  if (skippedCount === 0) return imported;
  const skipped = t('detail.skipped', {
    count: skippedCount,
    total: formatVnNumber(skippedCount, 0),
  });
  return t('detail.importedAndSkipped', { imported, skipped });
};

/** Where the import stands: its status, or in how many entries when that says more (3a, 5a). */
const composeState = (detail: IPayrollImportDetail, t: TFunction<'payrollImport'>): string => {
  const { employeeCount, entryCount, draftCount, status } = detail;
  const state = getPayrollImportState(detail);
  if (state === PARTLY_POSTED) {
    return t('detail.partlyPosted', {
      posted: formatVnNumber(entryCount - draftCount, 0),
      left: formatVnNumber(draftCount, 0),
    });
  }
  if (employeeCount === 0) return t('detail.noDraft');
  if (status === EPayrollImportStatus.Draft && entryCount === 0) return t('detail.noDraftLeft');
  return t(`status.${state}`);
};

/** Who posted the import, who cancelled it and why: what the design has no place for yet. */
const composeHistory = (detail: IPayrollImportDetail, t: TFunction<'payrollImport'>): string[] => {
  const { postedBy, postedAt, cancelledBy, cancelledAt, cancelReason } = detail;
  const lines: string[] = [];
  if (postedBy && postedAt) {
    const time = formatVnDateTime(new Date(postedAt));
    lines.push(t('detail.postedBy', { name: postedBy.name, time }));
  }
  if (cancelledBy && cancelledAt) {
    const time = formatVnDateTime(new Date(cancelledAt));
    lines.push(t('detail.cancelledBy', { name: cancelledBy.name, time }));
  }
  if (cancelReason) lines.push(t('detail.cancelReason', { reason: cancelReason }));
  return lines;
};

/**
 * The lines under the title (design 4.16 bước 3): "bang-luong-07-2025.xlsx · đã nhập 3 nhân viên,
 * bỏ qua 1 nhân viên · Nháp". The file name saves the file again, for who may take a file in or
 * post one (route 8.5); anyone else reads it as text.
 */
export const PayrollImportSummary = ({ detail }: { detail: IPayrollImportDetail }) => {
  const { t } = useTranslation('payrollImport');
  const canCreate = usePermission(EAuditModule.Fin13, EPermissionAction.Create);
  const canPost = usePermission(EAuditModule.Fin13, EPermissionAction.Post);
  const file = usePayrollImportFileDownload(detail);
  const history = composeHistory(detail, t);

  return (
    <div className={cn(styles.summary, 'mindra-text-sm-regular')}>
      <p className={styles.line}>
        <span className={styles.part}>
          {canCreate || canPost ? (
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
        <span className={styles.part}>{composeCounts(detail, t)}</span>
        <span className={styles.part}>{composeState(detail, t)}</span>
      </p>
      {history.length > 0 ? (
        <p className={styles.line}>
          {history.map((line) => (
            <span key={line} className={styles.part}>
              {line}
            </span>
          ))}
        </p>
      ) : null}
      {file.errorText ? (
        <p className={styles.error} role="alert">
          {file.errorText}
        </p>
      ) : null}
    </div>
  );
};
