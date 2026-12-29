import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useFormLeave, useHoldEscape } from '@/lib';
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
  useUpdatePartnerCompanySettingMutation,
} from '../use-partner-company-settings';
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
 * nor Escape closes it, as the request cannot be called back. Before, both ask once something was
 * typed (FIN-01 mục 6 dòng 19 g).
 */
export const EditPartnerCompanySettingDialog = ({
  partner,
  setting,
  onClose,
}: IEditPartnerCompanySettingDialogProps) => {
  const { t } = useTranslation('partner');
  const update = useUpdatePartnerCompanySettingMutation();
  const form = usePartnerCompanySettingForm(setting.saved);
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose });
  const isSaving = update.isPending;
  useHoldEscape(isSaving);

  // The save names the version of the row the dialog was filled from, `null` for a company that
  // had saved nothing (the server then checks that it still has not): someone else's save since
  // is refused, and nothing is saved.
  const handleSave = form.handleSubmit((input) => {
    update.mutate(
      {
        partnerId: partner.id,
        companyId: setting.company.id,
        input: { ...input, expectedUpdatedAt: setting.updatedAt },
      },
      { onSuccess: onClose },
    );
  });
  const handleOpenChange = (): void => {
    if (!isSaving) leaving.requestClose();
  };

  return (
    <Dialog open className={styles.dialog} onOpenChange={handleOpenChange}>
      <DialogHeader className={styles.header}>
        <DialogTitle>{t('companySetting.dialogTitle')}</DialogTitle>
        <DialogDescription>{t('companySetting.dialogDescription')}</DialogDescription>
      </DialogHeader>
      <form noValidate onSubmit={handleSave}>
        <div className={styles.body}>
          {update.isError ? (
            <Callout title={t('companySetting.saveFailed')} tone="destructive">
              {getCompanySettingErrorText(update.error, setting.company.name, t)}
            </Callout>
          ) : null}
          <PartnerCompanySettingFields
            company={setting.company.name}
            defaults={partner}
            form={form}
          />
        </div>
        <DialogFooter className={styles.footer}>
          <Button disabled={isSaving} onClick={leaving.requestClose} variant="outline">
            {t('form.cancel')}
          </Button>
          <Button disabled={isSaving} type="submit">
            {isSaving ? t('form.saving') : t('form.save')}
          </Button>
        </DialogFooter>
      </form>
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};
