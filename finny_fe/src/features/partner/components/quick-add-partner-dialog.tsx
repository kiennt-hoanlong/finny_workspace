import { useState } from 'react';

import { EPartnerSource, partnerRolesForAccount } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getStandingRefusal, useIsMounted } from '@/lib';
import { Callout } from '@mindra-ui';

import { getPartnerErrorText } from '../partner-error-text';
import { useCreatePartnerFlow } from '../use-create-partner-flow';
import { useCreatePartnerForm } from '../use-create-partner-form';
import { setPartnerServerError } from '../use-partner-form';
import { usePartnerRoleQuestion } from '../use-partner-role-question';
import { usePartnerToast } from '../use-partner-toast';
import { PartnerDuplicateQuestions } from './partner-duplicate-questions';
import { PartnerFormDialogFrame } from './partner-form-dialog-frame';
import { PartnerRoleQuestion } from './partner-role-question';
import { QuickAddPartnerFields } from './quick-add-partner-fields';

import type { IPartner } from '@finny/shared';

import type { TPartnerLineAccount } from '../types';

interface IQuickAddPartnerDialogProps {
  /** What was typed into the box "Đối tác": the name the new partner begins with. */
  typedName: string;
  /** The account of the line, which presets the roles (QT-33 a); `null` while the line has none. */
  account: TPartnerLineAccount | null;
  /**
   * The partner to put on the line: the one added, or the one the user chose to use instead.
   * Called once. The dialog asks about that partner itself (QT-22 c, QT-33 d): do not call
   * `usePartnerRoleQuestion().ask` for it, and keep the dialog until `onClose`.
   */
  onPick: (partner: IPartner) => void;
  /** "Hủy", or nothing more to ask: the caller takes the dialog away. */
  onClose: () => void;
}

/**
 * "Tạo nhanh đối tác" of design 4.4: a partner added from the box "Đối tác" of a voucher, without
 * leaving it. "Thêm" checks and asks what "Lưu" of the full form does (UC 4.2 bước 5). Open it only
 * for a user who may create partners, as `useWritePermission` tells (QT-19). The dialog is a form of
 * its own: put it outside the form of the voucher.
 */
export const QuickAddPartnerDialog = ({
  typedName,
  account,
  onPick,
  onClose,
}: IQuickAddPartnerDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const isMounted = useIsMounted();
  const presetRoles = account && partnerRolesForAccount(account.dueDateSource);
  const { form, submit, isCheckingCode } = useCreatePartnerForm({
    name: typedName.trim(),
    ...presetRoles,
  });
  // A partner is on the line: what is left are the questions about it, and the form is done with.
  const [isPicked, setIsPicked] = useState(false);
  const roleQuestion = usePartnerRoleQuestion(onClose);
  const flow = useCreatePartnerFlow({
    source: EPartnerSource.QuickCreate,
    onCreated: (saved) => {
      toast.showCreated(saved);
      if (!isMounted()) return;
      onPick(saved);
      onClose();
    },
    onUse: (partner) => {
      setIsPicked(true);
      onPick(partner);
    },
    onUsedExisting: (partner) => {
      if (!roleQuestion.ask(partner, account)) onClose();
    },
    onFieldError: (error) => {
      setPartnerServerError(form, error);
    },
  });
  // One "Thêm" tells one thing: what an earlier one failed on goes once "Thêm" is pressed again.
  const saveError = isCheckingCode ? null : getStandingRefusal(form.formState, flow.error);
  const entryNote = t('quickAdd.entryNote');

  const getDescription = (): string => {
    if (!account || !presetRoles) return entryNote;
    const role = t(presetRoles.isCustomer ? 'role.customer' : 'role.supplier');
    return `${t('quickAdd.presetNote', { account: account.code, role })} ${entryNote}`;
  };

  return (
    <>
      {isPicked ? null : (
        <PartnerFormDialogFrame
          description={getDescription()}
          isDirty={form.formState.isDirty}
          isOpen={!flow.duplicates}
          isSaving={isCheckingCode || flow.isSaving}
          onClose={onClose}
          submitLabel={t('quickAdd.submit')}
          submittingLabel={t('quickAdd.submitting')}
          title={t('form.createTitle')}
          notice={
            saveError ? (
              <Callout title={t('form.saveFailed')} tone="destructive">
                {getPartnerErrorText(saveError, 'save', t, tCommon)}
              </Callout>
            ) : null
          }
          onSubmit={(event) => {
            event.preventDefault();
            submit(flow.save);
          }}
        >
          <QuickAddPartnerFields form={form} />
        </PartnerFormDialogFrame>
      )}
      <PartnerDuplicateQuestions flow={flow} note={entryNote} />
      <PartnerRoleQuestion roleQuestion={roleQuestion} />
    </>
  );
};
