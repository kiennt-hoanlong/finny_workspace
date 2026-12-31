import { useSyncExternalStore } from 'react';

import { useMutation } from '@tanstack/react-query';

import { getAuditExportCount } from './api';
import { readAuditExportRun, subscribeAuditExportRun } from './export-run';

import type { TAuditExportRun } from './export-run';

/** The count the confirmation dialog announces, read by the press on "Xuất Excel". */
export const useAuditExportCountMutation = () => useMutation({ mutationFn: getAuditExportCount });

/** The export of this tab, wherever it was started. */
export const useAuditExportRun = (): TAuditExportRun =>
  useSyncExternalStore(subscribeAuditExportRun, readAuditExportRun, readAuditExportRun);
