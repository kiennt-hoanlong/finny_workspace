import { ENoticeStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/**
 * FIN-04 UC-02, "Màu": red for a failed notice, amber while it waits or is sent again by itself,
 * plain once sent or given up.
 */
const STATUS_VARIANTS = {
  [ENoticeStatus.Failed]: 'destructive',
  [ENoticeStatus.Waiting]: 'warning',
  [ENoticeStatus.Retrying]: 'warning',
  [ENoticeStatus.Sent]: 'secondary',
  [ENoticeStatus.Stopped]: 'secondary',
} as const satisfies Record<ENoticeStatus, TBadgeVariant>;

export const NoticeStatusBadge = ({ status }: { status: ENoticeStatus }) => {
  const { t } = useTranslation('notice');
  return <Badge variant={STATUS_VARIANTS[status]}>{t(`status.${status}`)}</Badge>;
};
