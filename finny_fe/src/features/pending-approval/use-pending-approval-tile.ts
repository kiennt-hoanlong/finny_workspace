import { useTranslation } from 'react-i18next';

import { EHomeTileId } from '@/constants';
import { PAYROLL_APPROVALS_PATH } from '@/features/employee';

import { usePendingRequestCount } from './use-pending-approvals';

import type { IHomeTile } from '@/constants';

/**
 * "Đề nghị chờ tôi duyệt (2)" of the home page (FIN-01 UC 4.1 bước 6, Figma 736:362217), whatever
 * roles the user holds; `null` when nothing waits. It says no number when a kind of request could
 * not be read.
 */
export const usePendingApprovalTile = (): IHomeTile | null => {
  const { t } = useTranslation('pendingApproval');
  const { total, isAnyWaiting } = usePendingRequestCount();
  if (!isAnyWaiting) return null;
  return {
    id: EHomeTileId.PendingApprovals,
    title: total === null ? t('title') : t('menuCount', { count: total }),
    figure: total === null ? undefined : t('count', { count: total }),
    description: t('tileDescription'),
    to: PAYROLL_APPROVALS_PATH,
  };
};
