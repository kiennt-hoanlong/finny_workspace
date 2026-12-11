import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { FileTextIcon, MenuItem } from '@mindra-ui';

import { PAYROLL_APPROVALS_PATH } from '../config';
import { usePendingApprovalsQuery } from '../use-payroll-requests';

/**
 * "Đề nghị chờ tôi duyệt (2)" in the account menu (Figma 736:362217, story question 2): the way an
 * approver reaches the requests waiting for them while Lark messages are not sent yet.
 */
export const PendingApprovalsMenuItem = () => {
  const { t } = useTranslation('employee');
  const navigate = useNavigate();
  const { data } = usePendingApprovalsQuery();
  const count = data?.length ?? 0;
  return (
    <MenuItem
      icon={<FileTextIcon />}
      onSelect={() => {
        void navigate(PAYROLL_APPROVALS_PATH);
      }}
    >
      {count > 0 ? t('pendingApprovals.menuCount', { count }) : t('pendingApprovals.title')}
    </MenuItem>
  );
};
