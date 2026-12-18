import { EDiscrepancyStatus, EReconciliationRunStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

const RUN_VARIANTS = {
  [EReconciliationRunStatus.Running]: 'info',
  [EReconciliationRunStatus.Done]: 'success',
  [EReconciliationRunStatus.Failed]: 'destructive',
} as const satisfies Record<EReconciliationRunStatus, TBadgeVariant>;

const LINE_VARIANTS = {
  [EDiscrepancyStatus.Open]: 'warning',
  [EDiscrepancyStatus.Resolved]: 'success',
} as const satisfies Record<EDiscrepancyStatus, TBadgeVariant>;

/** "Xong", "Lỗi", "Đang chạy" of a run (Figma 745:27015). */
export const RunStatusBadge = ({ status }: { status: EReconciliationRunStatus }) => {
  const { t } = useTranslation('reconciliation');
  return <Badge variant={RUN_VARIANTS[status]}>{t(`runStatus.${status}`)}</Badge>;
};

/** "Chưa xử lý", "Đã xử lý" of a line. */
export const LineStatusBadge = ({ status }: { status: EDiscrepancyStatus }) => {
  const { t } = useTranslation('reconciliation');
  return <Badge variant={LINE_VARIANTS[status]}>{t(`lineStatus.${status}`)}</Badge>;
};
