import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { PAYROLL_APPROVALS_PATH } from '@/features/employee';
import { FileTextIcon, MenuItem } from '@mindra-ui';

import { usePendingApprovalCount, useShowsPendingApprovals } from '../use-pending-approvals';

/**
 * "Đề nghị chờ tôi duyệt (2)" in the account menu (FIN-01 UC 4.2, Figma 736:362217): the way a
 * confirmer reaches the requests waiting for them while Lark messages are not sent yet. Only for
 * someone who may be asked to decide a request: a chief accountant, a director, the HR head.
 */
export const PendingApprovalsMenuItem = () => {
  const { t } = useTranslation('pendingApproval');
  const navigate = useNavigate();
  const isShown = useShowsPendingApprovals();
  const count = usePendingApprovalCount();
  if (!isShown) return null;
  return (
    <MenuItem
      icon={<FileTextIcon />}
      onSelect={() => {
        void navigate(PAYROLL_APPROVALS_PATH);
      }}
    >
      {count ? t('menuCount', { count }) : t('title')}
    </MenuItem>
  );
};
