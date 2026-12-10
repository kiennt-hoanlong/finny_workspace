import { useId } from 'react';

import { PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  Button,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  formatVnNumber,
  Input,
} from '@mindra-ui';

import { partnerImportSkipSchema } from '../schemas';
import styles from './partner-import-row-dialogs.module.css';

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

/** "Bỏ qua dòng này" (UC 4.6 step 6): no partner is created, the reason goes into the log. */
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
  const errorText = problem
    ? t(problem, { max: formatVnNumber(PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH, 0) })
    : undefined;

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
        <Field>
          <FieldLabel htmlFor={`${id}-reason`}>{t('import.pending.skipDialog.reason')}</FieldLabel>
          <Input
            aria-describedby={errorText ? `${id}-error` : undefined}
            aria-invalid={Boolean(errorText)}
            autoComplete="off"
            id={`${id}-reason`}
            placeholder={t('import.pending.skipDialog.placeholder')}
            {...form.register('reason')}
          />
          <FieldError id={`${id}-error`}>{errorText}</FieldError>
        </Field>
        {failureText ? (
          <p className={cn(styles.failure, 'mindra-text-sm-regular')} role="alert">
            {failureText}
          </p>
        ) : null}
        <DialogFooter>
          <Button onClick={onCancel} type="button" variant="outline">
            {t('form.cancel')}
          </Button>
          <Button disabled={isSubmitting} type="submit">
            {t('import.pending.skipDialog.confirm')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
};

interface IPartnerImportConfirmDialogProps {
  title: string;
  confirmText: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * A question before a choice is sent: using a partner again (QT-22 g), or creating a partner
 * with the tax code of a company of the group (QT-22 d). "Hủy" sends nothing.
 */
export const PartnerImportConfirmDialog = ({
  title,
  confirmText,
  onCancel,
  onConfirm,
}: IPartnerImportConfirmDialogProps) => {
  const { t } = useTranslation('partner');

  return (
    <Dialog open onOpenChange={onCancel}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onCancel} variant="outline">
          {t('form.cancel')}
        </Button>
        <Button onClick={onConfirm}>{confirmText}</Button>
      </DialogFooter>
    </Dialog>
  );
};
