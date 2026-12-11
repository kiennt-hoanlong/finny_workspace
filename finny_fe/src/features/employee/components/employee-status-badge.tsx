import { EEmployeeStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/** Figma 739:101223: green while working, neutral once resigned. */
const STATUS_VARIANTS = {
  [EEmployeeStatus.Active]: 'success',
  [EEmployeeStatus.Resigned]: 'secondary',
} as const satisfies Record<EEmployeeStatus, TBadgeVariant>;

export const EmployeeStatusBadge = ({ status }: { status: EEmployeeStatus }) => {
  const { t } = useTranslation('employee');
  return <Badge variant={STATUS_VARIANTS[status]}>{t(`status.${status}`)}</Badge>;
};
