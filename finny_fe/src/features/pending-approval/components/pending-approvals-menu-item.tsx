import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { PAYROLL_APPROVALS_PATH } from '@/features/employee';
import { FileTextIcon, MenuItem } from '@mindra-ui';

import { usePendingApprovalCount } from '../use-pending-approvals';

/**
 * "Đề nghị chờ tôi duyệt (2)" in the account menu (FIN-01 UC 4.2, Figma 736:362217): the way an
 * approver reaches the requests waiting for them while Lark messages are not sent yet.
 */
export const PendingApprovalsMenuItem = () => {
  const { t } = useTranslation('pendingApproval');
  const navigate = useNavigate();
  const count = usePendingApprovalCount();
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
