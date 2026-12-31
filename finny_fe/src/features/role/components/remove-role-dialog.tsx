import { useState } from 'react';

import { EApiErrorCode, EAssignBlock, isImmediateNoticeRole } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { PasswordActionDialog } from '@/features/auth';
import { hasErrorCode, useRoleNames } from '@/lib';
import { Callout } from '@mindra-ui';

import { composeRemoveErrorText, listHeld } from '../change-format';
import { getErrorMentions, joinNames } from '../format';
import { useRemoveRole } from '../hooks';
import styles from './company-roles.module.css';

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
 * "Gỡ" of one role (FIN-01 UC 4.9, removal steps 1 to 3; Figma 739:104369): the question, in the
 * words of G1a for a role of one's own and of G2d for the head of a department, and the caller's
 * password for a role of the seven (QT-03b). A refusal is said in the dialog, which stays open.
 */
export const RemoveRoleDialog = ({
  block,
  assigned,
  user,
  onClose,
  onDone,
}: IRemoveRoleDialogProps) => {
  const { t } = useTranslation(['role', 'common']);
  const { t: tCommon } = useTranslation('common');
  const { nameOf } = useRoleNames();
  const subject = { name: user.name, company: block.companyName };
  const words = { ...subject, role: nameOf(assigned.role, assigned.name) };
  const [headedNames, setHeadedNames] = useState(assigned.headOfDepartmentNames);
  const remove = useRemoveRole({
    onRemoved: () => onDone({ tone: 'success', text: t('remove.done', words) }),
    onFailed: (error) => {
      // Made the head of a department since the page was read: the dialog asks about it now.
      if (hasErrorCode(error, EApiErrorCode.DepartmentHeadConfirmationRequired)) {
        setHeadedNames(getErrorMentions(error));
      }
    },
  });
  const isHead = headedNames.length > 0;
  const kind = isHead ? 'head' : 'plain';
  // The block of one's own page offers no "Gán vai trò" for that reason.
  const whose = block.assignBlock === EAssignBlock.Self ? 'own' : 'other';
  const isHeadAsked = hasErrorCode(remove.error, EApiErrorCode.DepartmentHeadConfirmationRequired);
  const errorText =
    remove.error && !isHeadAsked
      ? composeRemoveErrorText(remove.error, assigned.role, subject, { t, tCommon })
      : null;

  return (
    <PasswordActionDialog
      isOpen
      attemptedAt={remove.attemptedAt}
      deed={t('remove.deed', words)}
      error={remove.error}
      hasPassword={isImmediateNoticeRole(assigned.role)}
      isPending={remove.isPending}
      onCancel={onClose}
      shouldShowError={errorText === null && !isHeadAsked}
      submitLabel={t(`remove.submit.${kind}.${whose}`)}
      submitVariant="destructive"
      title={t('remove.title')}
      description={t(`remove.question.${kind}.${whose}`, {
        ...words,
        departments: joinNames(headedNames),
      })}
      onConfirm={(password) =>
        remove.submit(
          {
            userId: user.id,
            companyId: block.companyId,
            role: assigned.role,
            expectedRoles: listHeld(block),
            isDepartmentHeadConfirmed: isHead || undefined,
          },
          password,
        )
      }
    >
      {errorText ? <Callout className={styles.wrap} title={errorText} tone="destructive" /> : null}
    </PasswordActionDialog>
  );
};
