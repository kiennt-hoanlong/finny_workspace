import { EPartnerCodeChangeStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/**
 * Design 4.10 draws "Chờ duyệt" (amber) and "Đã duyệt" (green). A rejected and a withdrawn
 * request are not drawn: red and neutral, as the library colors a failure and a closed matter.
 */
const STATUS_VARIANTS: Record<EPartnerCodeChangeStatus, TBadgeVariant> = {
  [EPartnerCodeChangeStatus.Pending]: 'warning',
  [EPartnerCodeChangeStatus.Approved]: 'success',
  [EPartnerCodeChangeStatus.Rejected]: 'destructive',
  [EPartnerCodeChangeStatus.Withdrawn]: 'secondary',
};

/** Status of a request to change a partner's code, next to the title of its page. */
export const PartnerCodeChangeStatusBadge = ({ status }: { status: EPartnerCodeChangeStatus }) => {
  const { t } = useTranslation('partner');
  return <Badge variant={STATUS_VARIANTS[status]}>{t(`codeChange.status.${status}`)}</Badge>;
};
