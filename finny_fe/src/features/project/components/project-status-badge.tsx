import { EProjectStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

const VARIANTS: Record<EProjectStatus, TBadgeVariant> = {
  [EProjectStatus.InProgress]: 'success',
  [EProjectStatus.Closed]: 'secondary',
};

/** "Đang thực hiện" in green, "Đã đóng" in grey (Figma 681:59966, 1482:79056). */
export const ProjectStatusBadge = ({ status }: { status: EProjectStatus }) => {
  const { t } = useTranslation('project');
  return <Badge variant={VARIANTS[status]}>{t(`status.${status}`)}</Badge>;
};
