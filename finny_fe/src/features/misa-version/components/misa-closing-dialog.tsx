import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { ChoiceReadNotice, LeaveFormQuestion } from '@/features/approval';
import { formatMonth } from '@/features/journal';
import { useFocusAfterSend, useFormLeave } from '@/lib';
import {
  Button,
  Callout,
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
  Select,
  SelectOption,
} from '@mindra-ui';

import { MisaClosingList } from './misa-closing-list';
import styles from './misa-closing.module.css';
import { useMisaClosingForm } from './use-misa-closing-form';

import type { IAccountingOverviewPeriod } from '@finny/shared';

interface IMisaClosingDialogProps {
  /** The periods of the company, newest first: a locked one can be closed too. */
  periods: readonly IAccountingOverviewPeriod[];
  /** "Kỳ hiện tại". */
  defaultPeriodId: string;
  onClose: () => void;
}

/**
 * "Chốt version MISA" (UC 4.19; Figma 1680:304637): every entry of the period still open becomes
 * "Đã chốt", but those left open.
 *
 * Not a <form>: nothing undoes a closing, and Enter on the period or on a box would send it. Only a
 * press of the button does.
 */
export const MisaClosingDialog = ({
  periods,
  defaultPeriodId,
  onClose,
}: IMisaClosingDialogProps) => {
  const { t } = useTranslation('misaVersion');
  const periodFieldId = useId();
  const emptyTextId = useId();
  const monthOf = (periodId: string): string => {
    const period = periods.find(({ id }) => id === periodId);
    return period ? formatMonth(period.startDate) : '';
  };
  const form = useMisaClosingForm({ defaultPeriodId, monthOf, onClose });
  const { periodId, list, entries, notice, isPending } = form;
  const leaving = useFormLeave({ isDirty: form.isDirty, onClose });
  useFocusAfterSend(isPending);
  const month = monthOf(periodId);
  const isEmpty = list.data?.length === 0;

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
        <DialogHeader>
          <DialogTitle>{t('closing.open')}</DialogTitle>
          <DialogDescription>{t('closing.description')}</DialogDescription>
        </DialogHeader>
        <Field data-invalid={isEmpty}>
          <FieldLabel className={styles.required} htmlFor={periodFieldId}>
            {t('closing.period')}
          </FieldLabel>
          <Select
            aria-describedby={isEmpty ? emptyTextId : undefined}
            aria-invalid={isEmpty}
            className={styles.period}
            disabled={isPending}
            id={periodFieldId}
            onChange={(event) => form.choosePeriod(event.target.value)}
            value={periodId}
          >
            {periods.map(({ id, startDate }) => (
              <SelectOption key={id} value={id}>
                {formatMonth(startDate)}
              </SelectOption>
            ))}
          </Select>
          <FieldError id={emptyTextId}>
            {isEmpty ? t('closing.empty', { period: month }) : null}
          </FieldError>
        </Field>
        {notice ? (
          <Callout title={notice.title} tone="destructive">
            {notice.text}
          </Callout>
        ) : null}
        <ChoiceReadNotice describeError={form.describeReadError} reads={[list]} />
        {entries.length > 0 ? (
          <>
            <MisaClosingList
              key={periodId}
              entries={entries}
              isLeftOpen={form.isLeftOpen}
              isLocked={isPending}
              onToggle={form.toggle}
              period={month}
            />
            <p aria-live="polite" className={cn(styles.note, 'mindra-text-sm-regular')}>
              {t('closing.summary', {
                closed: formatVnNumber(form.closedCount, 0),
                leftOpen: formatVnNumber(form.leftOpenCount, 0),
              })}
            </p>
          </>
        ) : null}
        <DialogFooter>
          <Button onClick={leaving.requestClose} variant="outline">
            {t('closing.cancel')}
          </Button>
          <Button disabled={isPending || entries.length === 0} onClick={form.submit}>
            {isPending ? t('closing.pending') : t('closing.submit')}
          </Button>
        </DialogFooter>
      </Dialog>
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
