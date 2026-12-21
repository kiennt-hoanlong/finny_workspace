import { useId } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { formatMonth } from '@/features/journal';
import {
  Button,
  Callout,
  Checkbox,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Select,
  SelectOption,
} from '@mindra-ui';

import { misaExportFormSchema } from '../form-schemas';
import styles from './misa-export.module.css';

import type { IAccountingOverviewPeriod } from '@finny/shared';

import type { TMisaExportFormValues } from '../form-schemas';

interface IMisaExportDialogProps {
  /** The periods of the company, newest first. */
  periods: readonly IAccountingOverviewPeriod[];
  /** What the dialog opens with: the period of the journal, or what was sent last. */
  defaultValues: TMisaExportFormValues;
  /** The period the check found without a posted entry (11a): said under "Kỳ" while chosen. */
  emptyPeriodId: string | null;
  /** Translated reason the last try failed. */
  error?: string;
  /** The check, the export or its file is on its way: both buttons wait. */
  isPending: boolean;
  onSubmit: (values: TMisaExportFormValues) => void;
  /** "Hủy", Escape or a click outside. */
  onClose: () => void;
}

/**
 * Dialog "Xuất sang MISA" (UC 4.7 bước 11; Figma 1475:257771, 11a 1475:259622): the period, then
 * "Chỉ bút toán chưa có trong lượt xuất nào" and the reminder about the partner directory, which
 * the design leaves out and the rules keep (D13).
 */
export const MisaExportDialog = ({
  periods,
  defaultValues,
  emptyPeriodId,
  error,
  isPending,
  onSubmit,
  onClose,
}: IMisaExportDialogProps) => {
  const { t } = useTranslation('journalBook');
  const formId = useId();
  const periodFieldId = useId();
  const periodErrorId = useId();
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TMisaExportFormValues>({
    resolver: zodResolver(misaExportFormSchema),
    defaultValues,
  });
  const chosenId = useWatch({ control, name: 'periodId' });
  const chosen = periods.find(({ id }) => id === chosenId);
  const emptyText =
    chosen?.id === emptyPeriodId
      ? t('misa.noEntries', { period: formatMonth(chosen.startDate) })
      : undefined;
  const requiredKey = errors.periodId?.message;
  const periodError = requiredKey ? t(requiredKey) : emptyText;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('misa.title')}</DialogTitle>
        <DialogDescription>{t('misa.description')}</DialogDescription>
      </DialogHeader>
      {/* The buttons sit in the footer, outside the form: "Xuất" names it in `form`. */}
      <form noValidate className={styles.body} id={formId} onSubmit={handleSubmit(onSubmit)}>
        <Field>
          <FieldLabel className={styles.required} htmlFor={periodFieldId}>
            {t('misa.period')}
          </FieldLabel>
          <Select
            aria-describedby={periodError ? periodErrorId : undefined}
            aria-invalid={periodError ? true : undefined}
            className={styles.select}
            id={periodFieldId}
            {...register('periodId')}
          >
            {periods.map(({ id, startDate }) => (
              <SelectOption key={id} value={id}>
                {formatMonth(startDate)}
              </SelectOption>
            ))}
          </Select>
          <FieldError id={periodErrorId}>{periodError}</FieldError>
        </Field>
        <label className={cn(styles.mark, 'mindra-text-sm-medium')}>
          <Checkbox {...register('onlyNew')} />
          {t('misa.onlyNew')}
        </label>
        <p className={cn(styles.reminder, 'mindra-text-xs-regular')}>{t('misa.partnerReminder')}</p>
        {error ? <Callout title={error} tone="destructive" /> : null}
      </form>
      <DialogFooter>
        <Button disabled={isPending} onClick={onClose} type="button" variant="outline">
          {t('misa.cancel')}
        </Button>
        <Button disabled={isPending} form={formId} type="submit">
          {isPending ? t('misa.submitting') : t('misa.submit')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
