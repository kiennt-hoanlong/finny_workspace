import { useEffect } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { refreshAfterWrite } from '@/lib';
import { formatVnNumber, useToast } from '@mindra-ui';

import { getAuditExportErrorText } from '../error-text';
import { settleAuditExportRun } from '../export-run';
import { useAuditExportRun } from '../hooks';

/**
 * Tells the outcome of the export of this tab in the corner of the screen, on whatever page the
 * user is by then (UC-04 step 5, E2): mounted once, above the pages. A file saved wrote a line
 * "Xuất", so the lists on screen are read again.
 */
export const AuditExportNotices = () => {
  const { t } = useTranslation('auditExport');
  const { t: tCommon } = useTranslation('common');
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const run = useAuditExportRun();

  useEffect(() => {
    if (run.status === 'done') {
      showToast(t('done', { count: formatVnNumber(run.rowCount, 0) }));
      void refreshAfterWrite(queryClient);
      settleAuditExportRun();
    }
    if (run.status === 'failed') {
      showToast(getAuditExportErrorText(run.error, t, tCommon), 'destructive');
      settleAuditExportRun();
    }
  }, [run, showToast, queryClient, t, tCommon]);

  return null;
};
