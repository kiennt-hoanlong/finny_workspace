import { EReviewAccountStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/** Figma 736:300616: green while the account is in use, neutral once locked. */
const STATUS_VARIANTS = {
  [EReviewAccountStatus.Active]: 'success',
  [EReviewAccountStatus.Locked]: 'secondary',
} as const satisfies Record<EReviewAccountStatus, TBadgeVariant>;

export const AccountStatusBadge = ({ status }: { status: EReviewAccountStatus }) => {
  const { t } = useTranslation('accessReview');
  return <Badge variant={STATUS_VARIANTS[status]}>{t(`review.accountStatus.${status}`)}</Badge>;
};
