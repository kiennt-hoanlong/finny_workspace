import { EApprovalRequestStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

const VARIANTS: Record<EApprovalRequestStatus, TBadgeVariant> = {
  [EApprovalRequestStatus.Pending]: 'warning',
  [EApprovalRequestStatus.Approved]: 'success',
  [EApprovalRequestStatus.Rejected]: 'destructive',
  [EApprovalRequestStatus.Withdrawn]: 'secondary',
  [EApprovalRequestStatus.Expired]: 'secondary',
};

/** Bảng 4.9c, in the colours of Figma 736:321965. */
export const ApprovalStatusBadge = ({ status }: { status: EApprovalRequestStatus }) => {
  const { t } = useTranslation('approval');
  return <Badge variant={VARIANTS[status]}>{t(`status.${status}`)}</Badge>;
};
