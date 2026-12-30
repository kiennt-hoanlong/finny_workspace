import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog, LeaveFormQuestion } from '@/features/approval';
import { getStandingRefusal, useFocusAfterSend, useFormLeave, useHoldEscape } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { getCompanySettingErrorText } from '../company-setting-format';
import {
  usePartnerCompanySettingForm,
  usePartnerSettingAccountsQuery,
} from '../use-partner-company-settings';
import { usePartnerToast } from '../use-partner-toast';
import { useSaveCompanySetting } from '../use-save-company-setting';
import styles from './edit-partner-company-setting-dialog.module.css';
import { PartnerCompanySettingFields } from './partner-company-setting-fields';

import type { IPartner, IPartnerCompanySetting } from '@finny/shared';

interface IEditPartnerCompanySettingDialogProps {
  partner: IPartner;
  /** The row of the company to edit. */
  setting: IPartnerCompanySetting;
  onClose: () => void;
}

/**
 * Dialog "Sửa thiết lập theo pháp nhân" (UC 4.7, design 4.7): what one company sets for the
 * partner. "Lưu" sends the five values together, as the PUT replaces the whole row. When it
 * fails, the dialog stays open with what was typed and says why; while it runs, neither "Hủy"
 * nor Escape closes it, as the request cannot be called back. Closing it once something was typed
 * asks first (MSG-CHUNG-37), and so does leaving an account with a balance on it (3d).
 */
export const EditPartnerCompanySettingDialog = ({
  partner,
  setting,
  onClose,
}: IEditPartnerCompanySettingDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const { id: companyId, name: companyName } = setting.company;
  const { data, isPending, isError } = usePartnerSettingAccountsQuery(partner.id, companyId);
  const saving = useSaveCompanySetting(({ company }) => {
    onClose();
    toast.showSettingSaved(partner, company);
  });
  const form = usePartnerCompanySettingForm(setting.saved);
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose });
  const { isSaving } = saving;
  useHoldEscape(isSaving);
  useFocusAfterSend(isSaving);

  // The save names the version of the row the dialog was filled from, `null` for a company that
  // had saved nothing (the server then checks that it still has not): someone else's save since
  // is refused, and nothing is saved.
  const handleSave = form.handleSubmit((input) => {
    saving.save({
      partnerId: partner.id,
      companyId,
      input: { ...input, expectedUpdatedAt: setting.updatedAt },
    });
  });
  const handleOpenChange = (): void => {
    if (!isSaving) leaving.requestClose();
  };

  const refusal = getStandingRefusal(form.formState, saving.error);
  const errorText = refusal
    ? getCompanySettingErrorText(refusal, companyName, t, tCommon)
    : undefined;
  const [question = '', ...others] = saving.oldBalances.map(({ from, to }) =>
    t('companySetting.oldBalance.question', { from, to }),
  );

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={handleOpenChange}>
        <DialogHeader className={styles.header}>
          <DialogTitle>{t('companySetting.dialogTitle')}</DialogTitle>
          <DialogDescription>{t('companySetting.dialogDescription')}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={handleSave}>
          <div className={styles.body}>
            {errorText ? (
              <Callout title={t('companySetting.saveFailed')} tone="destructive">
                {errorText}
              </Callout>
            ) : null}
            <PartnerCompanySettingFields
              accounts={{ accounts: data ?? [], isPending, isError }}
              company={companyName}
              defaults={partner}
              form={form}
            />
          </div>
          <DialogFooter className={styles.footer}>
            <Button
              disabled={isSaving}
              onClick={leaving.requestClose}
              type="button"
              variant="outline"
            >
              {t('form.cancel')}
            </Button>
            <Button disabled={isSaving} type="submit">
              {isSaving ? t('form.saving') : t('form.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...leaving.question} />
      <ConfirmQuestionDialog
        confirmLabel={t('companySetting.oldBalance.saveAnyway')}
        consequence={others.join(' ')}
        isOpen={question !== ''}
        isPending={isSaving}
        onCancel={saving.keepAccounts}
        onConfirm={saving.saveAnyway}
        question={question}
      />
    </>
  );
};
