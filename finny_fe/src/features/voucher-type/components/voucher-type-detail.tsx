import { useId, useState } from 'react';

import { EAuditModule, ECatalogStatus, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useWritePermission } from '@/features/access';
import { LeaveFormQuestion } from '@/features/approval';
import { getStandingRefusal, useFocusAfterSend, useFormLeave } from '@/lib';
import { Badge, Button, Callout, Card, cn } from '@mindra-ui';

import { composeVoucherTypeListPath } from '../config';
import { useVoucherTypeErrorText } from '../use-voucher-type-error-text';
import { useVoucherTypeFieldError, useVoucherTypeForm } from '../use-voucher-type-form';
import { useVoucherTypeSave } from '../use-voucher-type-save';
import { getVoucherTypeErrorField } from '../voucher-type-error-text';
import { AttachmentRulesCard } from './attachment-rules-card';
import { RegulationMissingDialog } from './regulation-missing-dialog';
import { VoucherTypeBreadcrumb } from './voucher-type-breadcrumb';
import { VoucherTypeFormFields } from './voucher-type-form-fields';
import { VoucherTypeNumberingFields } from './voucher-type-numbering-fields';
import styles from './voucher-type.module.css';

import type { IVoucherTypeDetail, IVoucherTypeInput } from '@finny/shared';

import type { IVoucherTypeFormValues } from '../schemas';

const { Fin02 } = EAuditModule;

/** The title of the page: the name and status of the type, or "Thêm loại chứng từ". */
const VoucherTypeTitle = ({ type }: { type: IVoucherTypeDetail | null }) => {
  const { t } = useTranslation('voucherType');
  if (type === null) {
    return <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.addTitle')}</h1>;
  }
  return (
    <>
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{type.name}</h1>
      <Badge variant={type.status === ECatalogStatus.Active ? 'success' : 'secondary'}>
        {t(`status.${type.status}`)}
      </Badge>
    </>
  );
};

interface IDetailActionsProps {
  formId: string;
  isEditing: boolean;
  isPending: boolean;
  isEditHeld: boolean;
  onEdit: () => void;
  onCancel: () => void;
}

/** The buttons at the top: "Sửa" while reading, "Hủy" and "Lưu" while editing (Figma 673:155700). */
const DetailActions = ({
  formId,
  isEditing,
  isPending,
  isEditHeld,
  onEdit,
  onCancel,
}: IDetailActionsProps) => {
  const { t } = useTranslation('voucherType');
  if (!isEditing) {
    return (
      <div className={styles.actions}>
        <Button disabled={isEditHeld} onClick={onEdit} variant="outline">
          {t('action.edit')}
        </Button>
      </div>
    );
  }
  return (
    <div className={styles.actions}>
      <Button onClick={onCancel} variant="outline">
        {t('action.cancel')}
      </Button>
      <Button disabled={isPending} form={formId} type="submit">
        {t('action.save')}
      </Button>
    </div>
  );
};

/**
 * The detail of a type, or "Thêm loại chứng từ" (4.10 bước 2 to 6; Figma 673:155700). A saved type
 * is read first; "Sửa" (4.10 bước 3, Update of FIN-02 at an active company) opens the form of
 * Bảng 4.10a with "Hủy" and "Lưu", and a save goes back to reading. "Thêm loại chứng từ" opens on
 * the form (Create). Then on a saved type its rules.
 */
export const VoucherTypeDetail = ({ type }: { type: IVoucherTypeDetail | null }) => {
  const { t } = useTranslation('voucherType');
  const formId = useId();
  const navigate = useNavigate();
  const errorText = useVoucherTypeErrorText();
  const { form, fillFrom, beginEdit, getVersion } = useVoucherTypeForm(type);
  const [isEditing, setIsEditing] = useState(type === null);
  const saving = useVoucherTypeSave(type);
  /** "Thêm loại chứng từ" goes back to the list; a saved type back to reading. */
  const leave = (): void => {
    if (type === null) {
      void navigate(composeVoucherTypeListPath(null));
      return;
    }
    form.reset();
    saving.leave();
    setIsEditing(false);
  };
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose: leave });
  const saveErrorText = saving.error ? errorText(saving.error) : null;
  // What the last "Lưu" sent, so a refusal under a field goes once that field changes.
  const [sentValues, setSentValues] = useState<IVoucherTypeFormValues | null>(null);
  const errorOf = useVoucherTypeFieldError(form, saving.error, saveErrorText, sentValues);
  const handleSaved = (saved: IVoucherTypeDetail, isLeft: boolean): void => {
    if (isLeft) {
      // Another edit may have begun: what was typed in it stays.
      fillFrom(saved, { keepDirtyValues: true });
      return;
    }
    leaving.release();
    fillFrom(saved);
    setIsEditing(false);
  };
  const handleSave = (input: IVoucherTypeInput): void => {
    setSentValues(form.getValues());
    saving.save(input, getVersion(), handleSaved);
  };
  const canWrite = useWritePermission(
    Fin02,
    type ? EPermissionAction.Update : EPermissionAction.Create,
  );
  const isFormError =
    getStandingRefusal(form.formState, saving.error) !== null &&
    getVoucherTypeErrorField(saving.error) === null;
  const isOpen = canWrite && isEditing;
  useFocusAfterSend(saving.isPending);

  return (
    <div className={styles.screen}>
      <VoucherTypeBreadcrumb current={type ? type.code : t('page.addTitle')} />
      <header className={styles.header}>
        <VoucherTypeTitle type={type} />
        {canWrite ? (
          <DetailActions
            formId={formId}
            isEditHeld={saving.isOpenedOnOldReading}
            isEditing={isEditing}
            isPending={saving.isPending}
            onCancel={leaving.requestClose}
            onEdit={() => {
              beginEdit();
              setIsEditing(true);
            }}
          />
        ) : null}
      </header>
      {isFormError && saveErrorText ? <Callout title={saveErrorText} tone="destructive" /> : null}
      <form noValidate id={formId} onSubmit={form.handleSubmit(handleSave)}>
        <Card className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
              {t('form.cardTitle')}
            </h2>
            <p className={cn(styles.cardHint, 'mindra-text-sm-regular')}>{t('form.cardHint')}</p>
          </div>
          <fieldset className={styles.fields} disabled={!isOpen}>
            <VoucherTypeFormFields errorOf={errorOf} form={form} type={type} />
            <VoucherTypeNumberingFields errorOf={errorOf} form={form} isEditing={isOpen} />
          </fieldset>
        </Card>
      </form>
      {type ? (
        <>
          <AttachmentRulesCard type={type} />
          <Callout title={t('rule.trackedTitle')} tone="info">
            {t('rule.trackedText')}
          </Callout>
        </>
      ) : null}
      {saving.held ? (
        <RegulationMissingDialog
          isPending={saving.isPending}
          missing={saving.held}
          onChoose={saving.choose}
        />
      ) : null}
      <LeaveFormQuestion {...leaving.question} />
    </div>
  );
};
