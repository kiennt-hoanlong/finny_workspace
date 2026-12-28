import { EApiErrorCode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ReadFailure } from '@/features/approval';
import { hasErrorCode } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { formatPeriodMention, getPeriodLabel } from '../fiscal-year-view';
import { usePeriodLockPreviewQuery } from '../hooks';
import { isFailedMidway } from '../period-error-text';
import { periodLockFormSchema } from '../schemas';
import { usePeriodErrorText, usePeriodLockMutation } from '../use-period-actions';
import styles from './fiscal-year.module.css';
import { PeriodLockConditions } from './period-lock-conditions';
import { PeriodLockWarnings } from './period-lock-warnings';
import { PeriodReadOnlyFields, PeriodReasonField } from './period-reason-field';

import type { IAccountingPeriodListItem, IPeriodLockPreview } from '@finny/shared';

import type { TPeriodReasonValues } from '../schemas';

interface IPeriodLockDialogProps {
  period: IAccountingPeriodListItem;
  /** The fiscal year of the period. */
  year: number;
  onClose: () => void;
  onLocked: (locked: IAccountingPeriodListItem, text: string) => void;
  /** 5a: the dialog closes and the page says nothing changed (Figma 1475:266945). */
  onFailed: (text: string) => void;
}

interface IPeriodLockFormProps extends IPeriodLockDialogProps {
  preview: IPeriodLockPreview;
  onRecheck: () => void;
}

/** Refusals that read the conditions again instead of a sentence: 3i, and 4a come meanwhile. */
const RECHECK_CODES = [
  EApiErrorCode.PeriodLockConditionsUnmet,
  EApiErrorCode.PeriodLockExpiresReopen,
] as const;

/**
 * The dialog once the conditions are read (bước 4, 3i, 4a, 4b, 5a). 4a is a yellow line, not a
 * question of its own (BA on issue #40): "Khóa kỳ" confirms it, "Không" and Esc close.
 *
 * Not a <form>: the dialog opens with the cursor in "Kỳ kế toán", where Enter would submit it and
 * lock the period. Only a press of the button does (mục 2.3 dòng 8).
 */
const PeriodLockForm = ({
  period,
  year,
  preview,
  onClose,
  onLocked,
  onFailed,
  onRecheck,
}: IPeriodLockFormProps) => {
  const { t } = useTranslation('fiscalYear');
  const errorText = usePeriodErrorText('periodLock.failed');
  const label = formatPeriodMention(preview.period);
  const lock = usePeriodLockMutation((locked) =>
    onLocked(locked, t('notice.locked', { period: label, company: preview.companyName })),
  );
  const form = useForm<TPeriodReasonValues>({
    resolver: zodResolver(periodLockFormSchema),
    defaultValues: { reason: '' },
  });
  const isRechecking = hasErrorCode(lock.error, ...RECHECK_CODES);
  const refusal = lock.error && !isRechecking ? errorText(lock.error) : null;
  const reasonError = form.formState.errors.reason?.message;

  const handleSubmit = form.handleSubmit(({ reason }) => {
    const trimmed = reason.trim();
    const input = {
      reason: trimmed === '' ? null : trimmed,
      ...(preview.expiringReopen ? { isExpiryConfirmed: true } : {}),
    };
    lock.mutate(
      { id: period.id, input },
      {
        // Something changed since the dialog read the conditions: show them as they are now.
        onError: (error) => {
          if (hasErrorCode(error, ...RECHECK_CODES)) onRecheck();
          if (isFailedMidway(error)) onFailed(errorText(error));
        },
      },
    );
  });

  return (
    <Dialog open className={styles.dialog} onOpenChange={onClose}>
      <div className={styles.dialogForm}>
        <DialogHeader>
          <DialogTitle>{t('periodLock.title')}</DialogTitle>
          <DialogDescription>
            {t('periodLock.question', { period: label, company: preview.companyName })}
          </DialogDescription>
        </DialogHeader>
        <PeriodReadOnlyFields action={t('action.lock')} period={getPeriodLabel(period.startDate)} />
        <PeriodLockConditions conditions={preview.conditions} periodId={period.id} year={year} />
        <PeriodLockWarnings preview={preview} />
        <PeriodReasonField
          errorText={reasonError ? t(reasonError) : undefined}
          hint={t('periodLock.reasonHint')}
          placeholder={t('periodLock.reasonPlaceholder')}
          {...form.register('reason')}
        />
        {refusal ? <Callout title={refusal} tone="destructive" /> : null}
        <DialogFooter>
          <Button onClick={onClose} type="button" variant="outline">
            {t('action.no')}
          </Button>
          <Button
            disabled={!preview.areConditionsMet || lock.isPending}
            onClick={handleSubmit}
            type="button"
            variant="destructive"
          >
            {t('action.lock')}
          </Button>
        </DialogFooter>
      </div>
    </Dialog>
  );
};

/**
 * "Khóa kỳ" (UC 4.4 bước 2 to 6; Figma 743:99905). The conditions are read each time it opens; a
 * read that fails says so in the dialog's place.
 */
export const PeriodLockDialog = ({
  period,
  year,
  onClose,
  onLocked,
  onFailed,
}: IPeriodLockDialogProps) => {
  const { t } = useTranslation('fiscalYear');
  const errorText = usePeriodErrorText('periodLock.failed');
  const preview = usePeriodLockPreviewQuery(period.id);

  if (preview.data) {
    return (
      <PeriodLockForm
        onClose={onClose}
        onFailed={onFailed}
        onLocked={onLocked}
        period={period}
        preview={preview.data}
        year={year}
        onRecheck={() => {
          void preview.refetch();
        }}
      />
    );
  }
  if (!preview.error) return null;
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('periodLock.title')}</DialogTitle>
      </DialogHeader>
      <ReadFailure
        describeError={errorText}
        error={preview.error}
        onRetry={() => {
          void preview.refetch();
        }}
      />
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('action.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
