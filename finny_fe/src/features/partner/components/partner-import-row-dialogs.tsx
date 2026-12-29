import { useId } from 'react';

import { PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getStandingRefusal } from '@/lib';
import {
  Button,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { partnerImportSkipSchema } from '../schemas';
import styles from './partner-import-row-dialogs.module.css';
import { PartnerTextField } from './partner-text-field';

import type { TPartnerImportSkipValues } from '../schemas';

interface IPartnerImportSkipDialogProps {
  rowNumber: number;
  onCancel: () => void;
  onSkip: (reason: string) => void;
  /** The row is being skipped: the dialog closes once it is. */
  isSubmitting: boolean;
  /** Why the row was not skipped; the reason typed stays to send again. */
  errorText?: string;
}

/** "Bỏ qua dòng này" (UC 4.6 step 6): no partner is added, the reason goes into the log. */
export const PartnerImportSkipDialog = ({
  rowNumber,
  onCancel,
  onSkip,
  isSubmitting,
  errorText: failureText,
}: IPartnerImportSkipDialogProps) => {
  const { t } = useTranslation('partner');
  const id = useId();
  const form = useForm<TPartnerImportSkipValues>({
    resolver: zodResolver(partnerImportSkipSchema),
    defaultValues: { reason: '' },
  });
  const problem = form.formState.errors.reason?.message;
  const refusalText = getStandingRefusal(form.formState, failureText);

  return (
    <Dialog open onOpenChange={onCancel}>
      <form
        noValidate
        className={styles.form}
        onSubmit={(event) => {
          void form.handleSubmit(({ reason }) => {
            onSkip(reason.trim());
          })(event);
        }}
      >
        <DialogHeader>
          <DialogTitle>{t('import.pending.skipDialog.title', { row: rowNumber })}</DialogTitle>
          <DialogDescription>{t('import.pending.skipDialog.description')}</DialogDescription>
        </DialogHeader>
        <PartnerTextField
          isRequired
          autoComplete="off"
          error={problem ? t(problem) : undefined}
          id={`${id}-reason`}
          label={t('reason.label')}
          maxLength={PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH}
          placeholder={t('import.pending.skipDialog.placeholder')}
          {...form.register('reason')}
        />
        {refusalText ? (
          <p className={cn(styles.failure, 'mindra-text-sm-regular')} role="alert">
            {refusalText}
          </p>
        ) : null}
        <DialogFooter>
          <Button onClick={onCancel} type="button" variant="outline">
            {t('detail.confirmNo')}
          </Button>
          <Button disabled={isSubmitting} type="submit">
            {t('import.pending.skipDialog.confirm')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
};
