import { useTranslation } from 'react-i18next';

import { formatVnNumber } from '@mindra-ui';

import { getPartnerImportName } from '../import-format';
import { isPartnerImportRunning } from '../queries';
import styles from './partner-import-run-status.module.css';

import type { IPartnerImport } from '@finny/shared';
import type { TFunction } from 'i18next';

/** Its status while the import runs, as its counts move with each refresh, then its counts. */
const getAnnouncement = (run: IPartnerImport, t: TFunction<'partner'>): string => {
  const name = getPartnerImportName(run);
  const status = t(`import.status.${run.status}`);
  if (isPartnerImportRunning(run)) return t('import.result.announceRunning', { name, status });
  return t('import.result.announceDone', {
    name,
    status,
    total: formatVnNumber(run.totalRows, 0),
    imported: formatVnNumber(run.importedCount, 0),
    error: formatVnNumber(run.errorCount, 0),
    skipped: formatVnNumber(run.skippedCount, 0),
    pending: formatVnNumber(run.pendingCount, 0),
  });
};

/**
 * What a screen reader says of the import shown under the list (design 4.6, step 1). The region
 * stays while the next page of imports is read, with nothing to say: the import shown next is then
 * read out as one picked is, which a status region added with its text would not be.
 */
export const PartnerImportRunStatus = ({ run }: { run?: IPartnerImport }) => {
  const { t } = useTranslation('partner');

  return (
    <p className={styles.hidden} role="status">
      {run ? getAnnouncement(run, t) : ''}
    </p>
  );
};
