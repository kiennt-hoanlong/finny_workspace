import { useTranslation } from 'react-i18next';

import { getPartnerErrorText, isPartnerOutOfDate } from '../partner-error-text';
import { PartnerConfirmDialog } from './partner-confirm-dialog';

import type { usePartnerRoleQuestion } from '../use-partner-role-question';

interface IPartnerRoleQuestionProps {
  /** What `usePartnerRoleQuestion` returns: nothing shows until its `ask` finds something to ask. */
  roleQuestion: ReturnType<typeof usePartnerRoleQuestion>;
}

/**
 * "Thêm tư cách Nhà cung cấp cho KH-03?" of design 4.4 (QT-33 d): the partner just put on a
 * journal line lacks the role that the account of the line expects.
 */
export const PartnerRoleQuestion = ({ roleQuestion }: IPartnerRoleQuestionProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const { missing, error } = roleQuestion;

  if (!missing) return null;

  const { partner, role, account } = missing;

  return (
    <PartnerConfirmDialog
      cancelLabel={t('roleQuestion.skip')}
      confirmLabel={t('roleQuestion.confirm')}
      isConfirmDisabled={isPartnerOutOfDate(error)}
      isPending={roleQuestion.isPending}
      onCancel={roleQuestion.skip}
      onConfirm={roleQuestion.confirm}
      pendingLabel={t('roleQuestion.pending')}
      title={t('roleQuestion.title', { role: t(`role.${role}`), code: partner.code })}
      description={t(`roleQuestion.description.${role}`, {
        account: account.code,
        code: partner.code,
        name: partner.name,
      })}
      error={
        error
          ? {
              title: t('roleQuestion.failed'),
              text: getPartnerErrorText(error, 'change', t, tCommon),
            }
          : null
      }
    />
  );
};
