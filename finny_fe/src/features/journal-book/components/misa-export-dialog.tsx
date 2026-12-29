import { useId } from 'react';

import { EMisaExportBlockerCode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ChoiceReadNotice } from '@/features/approval';
import { formatMonth } from '@/features/journal';
import { useReadFailureText } from '@/features/list-filter';
import { useFocusAfterSend, useKeptRead } from '@/lib';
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
import { useMisaNewPartnersQuery } from '../hooks';
import styles from './misa-export.module.css';

import type { IAccountingOverviewPeriod } from '@finny/shared';

import type { TMisaExportFormValues } from '../form-schemas';
import type { IMisaNothingFound } from '../misa-export-steps';

interface IMisaExportDialogProps {
  /** The periods of the company, newest first. */
  periods: readonly IAccountingOverviewPeriod[];
  /** What the dialog opens with: the period of the journal, or what was sent last. */
  defaultValues: TMisaExportFormValues;
  /** 11a, 11d: said under the field to change, until it is changed. */
  nothingFound: IMisaNothingFound | null;
  /** Translated reason the last try failed. */
  error?: string;
  /** The check, the export or its file is on its way: the fields and both buttons wait. */
  isPending: boolean;
  onSubmit: (values: TMisaExportFormValues) => void;
  /** "Hủy", Escape or a click outside. */
  onClose: () => void;
}

/**
 * Dialog "Xuất sang MISA" (UC 4.7 bước 11; Figma 1665:224913, 1823:71302): the period, with a
 * reminder when MISA has to get new partners first, then "Chỉ xuất bút toán chưa từng xuất sang
 * MISA". The reminder stops nothing.
 */
export const MisaExportDialog = ({
  periods,
  defaultValues,
  nothingFound,
  error,
  isPending,
  onSubmit,
  onClose,
}: IMisaExportDialogProps) => {
  const { t } = useTranslation('journalBook');
  const periodFieldId = useId();
  const periodErrorId = useId();
  const reminderId = useId();
  const noteId = useId();
  const nothingNewId = useId();
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TMisaExportFormValues>({
    resolver: zodResolver(misaExportFormSchema),
    defaultValues,
  });
  useFocusAfterSend(isPending);
  const [periodId, isOnlyNew] = useWatch({ control, name: ['periodId', 'onlyNew'] });
  const partners = useKeptRead(useMisaNewPartnersQuery(periodId));
  const describeFailure = useReadFailureText();
  const chosen = periods.find(({ id }) => id === periodId);
  const period = chosen ? formatMonth(chosen.startDate) : '';
  const nothing = nothingFound?.periodId === periodId ? nothingFound.code : null;
  const isEmpty = nothing === EMisaExportBlockerCode.NoEntries;
  const isNothingNew = nothing === EMisaExportBlockerCode.NothingNew && isOnlyNew;
  const requiredKey = errors.periodId?.message;
  const emptyText = isEmpty ? t('misa.noEntries', { period }) : undefined;
  const periodError = requiredKey ? t(requiredKey) : emptyText;
  // Nothing goes into MISA from a period that cannot be exported.
  const isReminded = !periodError && partners.data?.hasNewPartners === true;
  const reminderRef = isReminded ? reminderId : undefined;
  const isNotAsked = partners.failure !== null || partners.waiting === 'offline';

  return (
    <Dialog open className={styles.dialog} onOpenChange={onClose}>
      <form noValidate className={styles.form} onSubmit={handleSubmit(onSubmit)}>
        <DialogHeader>
          <DialogTitle>{t('misa.title')}</DialogTitle>
          <DialogDescription>{t('misa.description')}</DialogDescription>
        </DialogHeader>
        {/* Held as a whole: the form would read a box disabled by itself as cleared. */}
        <fieldset className={styles.fields} disabled={isPending}>
          <Field>
            <FieldLabel className={styles.required} htmlFor={periodFieldId}>
              {t('misa.period')}
            </FieldLabel>
            <Select
              aria-describedby={periodError ? periodErrorId : reminderRef}
              aria-invalid={periodError ? true : undefined}
              className={styles.select}
              id={periodFieldId}
              {...register('periodId')}
            >
              {periods.length === 0 ? (
                <SelectOption value="">{t('misa.periodPlaceholder')}</SelectOption>
              ) : null}
              {periods.map(({ id, startDate }) => (
                <SelectOption key={id} value={id}>
                  {formatMonth(startDate)}
                </SelectOption>
              ))}
            </Select>
            <FieldError id={periodErrorId}>{periodError}</FieldError>
            {isReminded ? (
              <p
                className={cn(styles.reminder, 'mindra-text-xs-regular')}
                id={reminderId}
                role="status"
              >
                {t('misa.partnerReminder')}
              </p>
            ) : null}
          </Field>
          <label className={cn(styles.mark, 'mindra-text-sm-medium')}>
            <Checkbox
              aria-describedby={isNothingNew ? `${noteId} ${nothingNewId}` : noteId}
              {...register('onlyNew')}
            />
            {t('misa.onlyNew')}
          </label>
          <p className={cn(styles.note, 'mindra-text-sm-regular')} id={noteId}>
            {t('misa.onlyNewNote')}
          </p>
          <FieldError id={nothingNewId}>
            {isNothingNew ? t('misa.nothingNew', { period }) : null}
          </FieldError>
        </fieldset>
        {isNotAsked ? (
          <ChoiceReadNotice describeError={describeFailure} reads={[partners]} />
        ) : null}
        {error ? <Callout title={error} tone="destructive" /> : null}
        <DialogFooter>
          <Button disabled={isPending} onClick={onClose} variant="outline">
            {t('misa.cancel')}
          </Button>
          <Button disabled={isPending} type="submit">
            {isPending ? t('misa.submitting') : t('misa.submit')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
};
