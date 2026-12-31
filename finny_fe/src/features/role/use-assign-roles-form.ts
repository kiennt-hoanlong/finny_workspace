import { useState } from 'react';

import { EApiErrorCode, ERoleOptionBlock, isImmediateNoticeRole } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { isPasswordRefusal } from '@/features/auth';
import { hasErrorCode, useFormLeave, useIsLeaveAsked, useRoleNames } from '@/lib';

import {
  composeAssignErrorText,
  composeConflictText,
  listHeld,
  readConflict,
  sortRoles,
} from './change-format';
import { joinNames } from './format';
import { useAssignRoles } from './hooks';
import { useRoleChoice } from './use-role-choice';

import type { ECompanyRole, ICompanyRoles, IUserDetail } from '@finny/shared';

import type { IRoleNotice } from './types';

interface IAssignRolesFormOptions {
  block: ICompanyRoles;
  user: IUserDetail;
  onClose: () => void;
  onDone: (notice: IRoleNotice) => void;
}

/**
 * "Gán vai trò" at one company (FIN-01 UC 4.9, steps 2 to 4): the choice (`useRoleChoice`), then
 * "Lưu", which asks for the password in a dialog of its own when a role of the seven is chosen
 * (QT-03b). Left with "Đóng", that dialog saves nothing and the choice stays.
 */
export const useAssignRolesForm = ({ block, user, onClose, onDone }: IAssignRolesFormOptions) => {
  const { t } = useTranslation(['role', 'common']);
  const { t: tCommon } = useTranslation('common');
  const { nameOf } = useRoleNames();
  const [isPasswordAsked, setIsPasswordAsked] = useState(false);
  // One question at a time: the pair waits for the answer about leaving.
  const isLeaveQuestionShown = useIsLeaveAsked();

  const subject = { name: user.name, company: block.companyName };
  const sayRole = (role: ECompanyRole): string => {
    const option = block.options.find((each) => each.role === role);
    return option ? nameOf(role, option.name) : role;
  };
  const say = (list: ECompanyRole[]): string => joinNames(sortRoles(list).map(sayRole));
  const assign = useAssignRoles({
    onAssigned: ({ roles: assigned }) =>
      onDone({ tone: 'success', text: t('assign.done', { ...subject, roles: say(assigned) }) }),
    // Another password would not help: the form says why.
    onFailed: (error) => {
      if (!isPasswordRefusal(error)) setIsPasswordAsked(false);
    },
  });

  const choice = useRoleChoice(block, () => {
    // What was said is about the choice before.
    if (!assign.isPending) assign.reset();
  });
  const { roles, refusal } = choice;
  const leaving = useFormLeave({ isDirty: roles.length > 0, onClose });
  /** Asked by the backend: the roles or the company changed since the page read them. */
  const lateConflict = hasErrorCode(assign.error, EApiErrorCode.DualRoleConfirmationRequired)
    ? readConflict(assign.error, block.options)
    : null;
  const question = choice.question ?? lateConflict;
  const sensitiveRoles = roles.filter(isImmediateNoticeRole);

  const send = (password = ''): void =>
    assign.submit(
      {
        userId: user.id,
        companyId: block.companyId,
        roles,
        // `block` stays as the dialog opened on it, whatever the page reads again behind it.
        expectedRoles: listHeld(block),
        isDualRoleConfirmed: choice.isPairConfirmed || undefined,
      },
      password,
    );
  const save = (): void => {
    if (sensitiveRoles.length === 0) {
      send();
      return;
    }
    assign.reset();
    setIsPasswordAsked(true);
  };
  const forgetLateConflict = (): void => {
    if (lateConflict) assign.reset();
  };

  const getErrorText = (): string | null => {
    if (refusal) return composeConflictText(refusal, sayRole, t);
    if (!assign.error || lateConflict || isPasswordAsked) return null;
    const { options } = block;
    return composeAssignErrorText(assign.error, { ...subject, options, sayRole, t, tCommon });
  };
  const errorText = getErrorText();

  return {
    toggle: choice.toggle,
    /** The answer on its way is about this choice. */
    isSending: assign.isPending,
    leaving,
    submit: choice.submit(save),
    canSave: roles.length > 0 && refusal === null && !assign.isPending,
    errorText,
    isResigned: hasErrorCode(assign.error, EApiErrorCode.RoleHolderResigned),
    /** What the common sentences say: a lost connection, a password refused after "Đóng". */
    otherError:
      errorText === null && !lateConflict && !isPasswordAsked && assign.error
        ? { error: assign.error, attemptedAt: assign.attemptedAt }
        : null,
    pairQuestion: {
      text: question && !isLeaveQuestionShown ? composeConflictText(question, sayRole, t) : null,
      onCancel: () => {
        choice.dropQuestion();
        forgetLateConflict();
      },
      onConfirm: () => {
        choice.confirmPair();
        forgetLateConflict();
      },
    },
    passwordDialog: {
      isOpen: isPasswordAsked,
      description: t('auth.confirmPassword.deed', {
        ns: 'common',
        deed: t('assign.deed', { roles: say(sensitiveRoles) }),
      }),
      error: assign.error,
      isPending: assign.isPending,
      attemptedAt: assign.attemptedAt,
      onCancel: () => {
        setIsPasswordAsked(false);
        if (!assign.isPending) assign.reset();
      },
      onConfirm: send,
    },
    isChecked: (role: ECompanyRole, why: ERoleOptionBlock | null): boolean =>
      why === null ? roles.includes(role) : why === ERoleOptionBlock.Assigned,
  };
};
