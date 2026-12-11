import { EPartnerCodeChangeStepStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/**
 * Design 4.10 draws "Bỏ qua", "Đang chờ" and "Đã duyệt". A step the request closed before
 * deciding has no result: it shows the dash of the locale file, not a badge.
 */
const RESULT_VARIANTS: Partial<Record<EPartnerCodeChangeStepStatus, TBadgeVariant>> = {
  [EPartnerCodeChangeStepStatus.Skipped]: 'secondary',
  [EPartnerCodeChangeStepStatus.Waiting]: 'warning',
  [EPartnerCodeChangeStepStatus.Upcoming]: 'outline',
  [EPartnerCodeChangeStepStatus.Approved]: 'success',
  [EPartnerCodeChangeStepStatus.Rejected]: 'destructive',
};

interface IPartnerCodeChangeStepResultProps {
  status: EPartnerCodeChangeStepStatus;
}

/** Column "Kết quả" of the card "Các bước duyệt". */
export const PartnerCodeChangeStepResult = ({ status }: IPartnerCodeChangeStepResultProps) => {
  const { t } = useTranslation('partner');
  const variant = RESULT_VARIANTS[status];
  const text = t(`codeChange.steps.result.${status}`);

  if (!variant) return <span>{text}</span>;
  return <Badge variant={variant}>{text}</Badge>;
};
