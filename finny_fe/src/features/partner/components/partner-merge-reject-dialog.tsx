import { useId } from 'react';

import { PARTNER_MERGE_REJECT_REASON_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getStandingRefusal } from '@/lib';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { partnerMergeRejectSchema } from '../schemas';
import { PartnerMergeErrorCallout } from './partner-merge-error-callout';
import styles from './partner-merge-reject-dialog.module.css';
import { PartnerTextField } from './partner-text-field';

import type { TPartnerMergeRejectValues } from '../schemas';

interface IPartnerMergeRejectDialogProps {
  /** "Từ chối đề xuất" with a reason: the suggestion is rejected and the pair remembered. */
  onReject: (reason: string) => void;
  /**
   * "Không" or Escape: closes the dialog. Before "Từ chối đề xuất" nothing changes; a rejection
   * already sent still completes, and the page shows how it ended.
   */
  onDismiss: () => void;
  /** The rejection is on its way: "Từ chối đề xuất" waits for it, and says so. */
  isPending?: boolean;
  /** Translated reason the last rejection failed. It takes the focus as it shows. */
  error?: string;
}

/** Dialog "Từ chối đề xuất gộp" of UC 4.9 3a (design 4.9 Bước 7, Figma 739:110148). */
export const PartnerMergeRejectDialog = ({
  onReject,
  onDismiss,
  isPending = false,
  error,
}: IPartnerMergeRejectDialogProps) => {
  const { t } = useTranslation('partner');
  const formId = useId();
  const reasonId = useId();
  const { register, handleSubmit, formState } = useForm<TPartnerMergeRejectValues>({
    resolver: zodResolver(partnerMergeRejectSchema),
    defaultValues: { reason: '' },
  });
  const { errors, isSubmitting } = formState;
  const reasonError = errors.reason?.message;
  const refusal = getStandingRefusal(formState, error);
  const handleReject = ({ reason }: TPartnerMergeRejectValues): void => {
    onReject(reason);
  };

  return (
    <Dialog open className={styles.dialog} onOpenChange={onDismiss}>
      <DialogHeader className={styles.header}>
        <DialogTitle>{t('merge.reject.title')}</DialogTitle>
        <DialogDescription>{t('merge.reject.description')}</DialogDescription>
      </DialogHeader>
      {/* The buttons sit in the dialog's footer, outside the form: "Từ chối đề xuất" names it in
          `form`. */}
      <form noValidate className={styles.body} id={formId} onSubmit={handleSubmit(handleReject)}>
        <PartnerTextField
          isRequired
          autoComplete="off"
          error={reasonError ? t(reasonError) : undefined}
          id={reasonId}
          label={t('reason.label')}
          maxLength={PARTNER_MERGE_REJECT_REASON_MAX_LENGTH}
          placeholder={t('merge.reject.reasonPlaceholder')}
          {...register('reason')}
        />
        {/* "Từ chối đề xuất" is held while saving, so the focus would fall back to the dialog: the
            failure takes it. */}
        {refusal ? <PartnerMergeErrorCallout title={refusal} /> : null}
      </form>
      <DialogFooter className={styles.footer}>
        {/* Not held while saving: Escape cannot be held either (the browser closes a modal
            dialog on a second Escape), so both ways out behave the same. */}
        <Button onClick={onDismiss} type="button" variant="outline">
          {t('merge.reject.cancel')}
        </Button>
        {/* Held from the click itself, while the reason is checked: a second click sends nothing. */}
        <Button disabled={isPending || isSubmitting} form={formId} type="submit">
          {isPending ? t('form.saving') : t('merge.reject.save')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
