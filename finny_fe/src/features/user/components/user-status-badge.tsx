import { EUserAccountStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/** Figma 382:920: green for an account in use, amber for a temporary lock, neutral once locked. */
const STATUS_VARIANTS = {
  [EUserAccountStatus.Active]: 'success',
  [EUserAccountStatus.TempLocked]: 'warning',
  [EUserAccountStatus.Locked]: 'secondary',
} as const satisfies Record<EUserAccountStatus, TBadgeVariant>;

export const UserStatusBadge = ({ status }: { status: EUserAccountStatus }) => {
  const { t } = useTranslation('user');
  return <Badge variant={STATUS_VARIANTS[status]}>{t(`status.${status}`)}</Badge>;
};
