import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { formatVnNumber } from '@mindra-ui';

import { useWatchPartnerImports } from '../use-partner-import-watch';
import { usePartnerImportPendingCountQuery } from '../use-partner-imports';

/**
 * "Nhập từ Excel (2 dòng chờ chọn)", or the plain text while nothing waits or the count loads. An
 * import left running on the import page still has the count, and the list, read once it stops.
 */
const PartnerImportPendingLabel = () => {
  const { t } = useTranslation('partner');
  const { data: pending = 0 } = usePartnerImportPendingCountQuery();
  useWatchPartnerImports();

  return pending > 0
    ? t('list.importPending', { count: pending, total: formatVnNumber(pending, 0) })
    : t('list.import');
};

/**
 * The text of "Nhập từ Excel" on the partner list. Who may create partners decides the rows that
 * wait for a choice, so only they see how many wait (UC 4.6, sync step 7); for anyone else the
 * count is not even read.
 */
export const PartnerImportLabel = () => {
  const { t } = useTranslation('partner');
  const canDecide = useWritePermission(EAuditModule.Fin03, EPermissionAction.Create);

  return canDecide ? <PartnerImportPendingLabel /> : t('list.import');
};
