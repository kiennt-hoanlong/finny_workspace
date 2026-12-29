import { useId, useMemo } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useController, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useFormLeave } from '@/lib';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { createPartnerMergeSuggestSchema } from '../schemas';
import { usePartnerMergeSuggestCreation } from '../use-partner-merge-suggest-creation';
import { PartnerMergeErrorCallout } from './partner-merge-error-callout';
import { PartnerMergePicker } from './partner-merge-picker';
import styles from './partner-merge-suggest-dialog.module.css';

import type { ICreatePartnerMergeSuggestionInput, IPartner } from '@finny/shared';

import type { TPartnerMergeSuggestValues } from '../schemas';

interface IPartnerMergeSuggestDialogProps {
  /** The partner of the page: the first of the pair. */
  partner: IPartner;
  /**
   * "Hủy" or Escape, once agreed to if a partner was picked: closes the dialog. A suggestion already sent is still made, but its page
   * does not open; sending the pair again opens it (1d).
   */
  onDismiss: () => void;
}

/**
 * Dialog "Đề xuất gộp" of design 4.9 Bước 2 (Figma 739:109430), on the partner page: the user
 * pairs the partner with another one, for an accountant to decide on the compare page (UC 4.9
 * step 1).
 */
export const PartnerMergeSuggestDialog = ({
  partner,
  onDismiss,
}: IPartnerMergeSuggestDialogProps) => {
  const { t } = useTranslation('partner');
  const formId = useId();
  const pickerId = useId();
  const schema = useMemo(() => createPartnerMergeSuggestSchema(partner.id), [partner.id]);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting, isDirty },
  } = useForm<TPartnerMergeSuggestValues, unknown, ICreatePartnerMergeSuggestionInput>({
    resolver: zodResolver(schema),
    defaultValues: { secondPartnerId: '' },
    // The page's own partner is refused as soon as it is picked (1a), not on "Tạo đề xuất".
    mode: 'onChange',
  });
  const {
    field: { ref: pickRef, name: pickName, value: pickedId, onChange, onBlur },
    fieldState: { error: pickError },
  } = useController({ control, name: 'secondPartnerId' });
  const leaving = useFormLeave({ isDirty, onClose: onDismiss });
  const creation = usePartnerMergeSuggestCreation(pickedId, leaving.release);

  const handlePick = (partnerId: string): void => {
    onChange(partnerId);
    creation.clearError();
  };

  return (
    <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
      <DialogHeader className={styles.header}>
        <DialogTitle>
          {t('merge.suggest.title', { code: partner.code, name: partner.name })}
        </DialogTitle>
        <DialogDescription>{t('merge.suggest.description')}</DialogDescription>
      </DialogHeader>
      {/* The buttons sit in the dialog's footer, outside the form: "Tạo đề xuất" names it in
          `form`. */}
      <form noValidate className={styles.body} id={formId} onSubmit={handleSubmit(creation.create)}>
        <PartnerMergePicker
          ref={pickRef}
          error={pickError?.message ? t(pickError.message) : undefined}
          id={pickerId}
          name={pickName}
          onBlur={onBlur}
          onPick={handlePick}
          value={pickedId}
        />
        {/* "Tạo đề xuất" is held while sending, so the focus would fall back to the dialog: the
            failure takes it. */}
        {creation.error ? <PartnerMergeErrorCallout title={creation.error} /> : null}
      </form>
      <DialogFooter className={styles.footer}>
        {/* Not held while sending: Escape cannot be held either, so both ways out behave the
            same. */}
        <Button onClick={leaving.requestClose} type="button" variant="outline">
          {t('form.cancel')}
        </Button>
        {/* Held from the click itself, while the pick is checked: a second click sends nothing. */}
        <Button disabled={creation.isCreating || isSubmitting} form={formId} type="submit">
          {creation.isCreating ? t('form.saving') : t('merge.suggest.submit')}
        </Button>
      </DialogFooter>
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};
