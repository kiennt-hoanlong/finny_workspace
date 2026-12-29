import { isImmediateNoticeRole } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { PasswordActionDialog } from '@/features/auth';
import { useRoleNames } from '@/lib';

import { hasErrorText } from '../format';
import { useRemoveRole } from '../hooks';

import type { IAssignedRole, ICompanyRoles, IUserDetail } from '@finny/shared';

import type { IRoleNotice } from '../types';

interface IRemoveRoleDialogProps {
  block: ICompanyRoles;
  assigned: IAssignedRole;
  user: IUserDetail;
  onClose: () => void;
  /** The role is removed, this dialog open or left since. */
  onDone: (notice: IRoleNotice) => void;
}

/**
 * "Gỡ" of one role (FIN-01 UC 4.9, removal steps 1 to 3; Figma 739:104369): the question, and the
 * caller's password for a role of the seven (QT-03b).
 */
export const RemoveRoleDialog = ({
  block,
  assigned,
  user,
  onClose,
  onDone,
}: IRemoveRoleDialogProps) => {
  const { t } = useTranslation('role');
  const { nameOf } = useRoleNames();
  const words = {
    role: nameOf(assigned.role, assigned.name),
    name: user.name,
    company: block.companyName,
  };
  const remove = useRemoveRole(() => onDone({ tone: 'success', text: t('remove.done', words) }));

  return (
    <PasswordActionDialog
      isOpen
      attemptedAt={remove.attemptedAt}
      deed={t('remove.deed', words)}
      description={t('remove.question', words)}
      error={remove.error}
      hasPassword={isImmediateNoticeRole(assigned.role)}
      isPending={remove.isPending}
      onCancel={onClose}
      shouldShowError={hasErrorText(remove.error)}
      submitLabel={t('remove.submit')}
      submitVariant="destructive"
      title={t('remove.title')}
      onConfirm={(password) =>
        remove.submit(
          { userId: user.id, companyId: block.companyId, role: assigned.role },
          password,
        )
      }
    />
  );
};
