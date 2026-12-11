import { EDepartmentStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/** Figma 736:295173: green for a department in use, neutral once it is no longer used. */
const STATUS_VARIANTS = {
  [EDepartmentStatus.Active]: 'success',
  [EDepartmentStatus.Inactive]: 'secondary',
} as const satisfies Record<EDepartmentStatus, TBadgeVariant>;

export const DepartmentStatusBadge = ({ status }: { status: EDepartmentStatus }) => {
  const { t } = useTranslation('department');
  return <Badge variant={STATUS_VARIANTS[status]}>{t(`status.${status}`)}</Badge>;
};
