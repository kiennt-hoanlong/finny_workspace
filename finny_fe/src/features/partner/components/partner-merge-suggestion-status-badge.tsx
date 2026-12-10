import { EPartnerMergeSuggestionStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/**
 * Design 4.9 draws "Chờ xác nhận" in amber. A merged and a rejected suggestion are not drawn: both
 * are closed matters, neutral (plan §1.5).
 */
const STATUS_VARIANTS: Record<EPartnerMergeSuggestionStatus, TBadgeVariant> = {
  [EPartnerMergeSuggestionStatus.Pending]: 'warning',
  [EPartnerMergeSuggestionStatus.Merged]: 'secondary',
  [EPartnerMergeSuggestionStatus.Rejected]: 'secondary',
};

/** Status of a merge suggestion: in the list, and beside the title of its compare page. */
export const PartnerMergeSuggestionStatusBadge = ({
  status,
}: {
  status: EPartnerMergeSuggestionStatus;
}) => {
  const { t } = useTranslation('partner');
  return <Badge variant={STATUS_VARIANTS[status]}>{t(`merge.status.${status}`)}</Badge>;
};
