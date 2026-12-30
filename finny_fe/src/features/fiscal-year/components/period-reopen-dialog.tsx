import { useRef } from 'react';

import { EApprovalRequestKind, EPeriodReopenOutcome } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ApprovalSendDialog, useSendSummary } from '@/features/approval';
import { ConfirmPasswordDialog, useSessionQuery } from '@/features/auth';
import { getStandingRefusal, isFailedMidway, useFocusAfterSend } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { getPeriodLabel } from '../fiscal-year-view';
import { useRefreshFiscalYears } from '../hooks';
import { isReopenBlocked } from '../period-error-text';
import { periodReopenFormSchema } from '../schemas';
import {
  usePeriodErrorText,
  usePeriodReopenWithPassword,
  useReopenRequestSend,
} from '../use-period-actions';
import styles from './fiscal-year.module.css';
import { PeriodBlockedDialog } from './period-blocked-dialog';
import { PeriodReadOnlyFields, PeriodReasonField } from './period-reason-field';

import type { IAccountingPeriodListItem, IPeriodReopenResult } from '@finny/shared';

import type { TPeriodReasonValues } from '../schemas';

interface IPeriodReopenDialogProps {
  period: IAccountingPeriodListItem;
  onClose: () => void;
  /** The toast of Bảng 3.2 row 4, with its second line when Figma draws one. */
  onDone: (period: IAccountingPeriodListItem, text: string, description?: string) => void;
  /** A failure mid-way: the dialog closes and the page says so. */
  onFailed: (text: string) => void;
}

/** The toast of Bảng 3.2 row 4 for what the backend did: reopened, or sent to the CEO. */
const useReopenToast = () => {
  const { t } = useTranslation('fiscalYear');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  return ({ outcome, period }: IPeriodReopenResult): string =>
    t(outcome === EPeriodReopenOutcome.Reopened ? 'notice.reopened' : 'notice.reopenSent', {
      period: getPeriodLabel(period.startDate),
      company,
    });
};

/**
 * "Mở lại kỳ" (UC 4.4 Mở lại bước 3 to 5; Figma 743:101845): the reason is required (3a). A
 * refusal of 1a to 2b replaces it with "Chưa mở lại được kỳ …" (Figma 1475:267726). Not a <form>,
 * as `PeriodLockForm`: Enter in a read-only field does nothing (mục 2.3 dòng 8).
 */
const PeriodReopenForm = ({ period, onClose, onDone, onFailed }: IPeriodReopenDialogProps) => {
  const { t } = useTranslation('fiscalYear');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const errorText = usePeriodErrorText('periodReopen.failed');
  const toastOf = useReopenToast();
  const reopen = usePeriodReopenWithPassword(
    (result) => onDone(result.period, toastOf(result)),
    (error) => {
      if (isFailedMidway(error)) onFailed(errorText(error));
    },
  );
  useFocusAfterSend(reopen.dialog.isPending);
  // The password dialog shows its own refusals (wrong password, locked); the rest show here.
  const refusal = reopen.dialog.isOpen ? null : reopen.dialog.error;
  const form = useForm<TPeriodReasonValues>({
    resolver: zodResolver(periodReopenFormSchema),
    defaultValues: { reason: '' },
  });
  const standing = getStandingRefusal(form.formState, refusal);
  const label = getPeriodLabel(period.startDate);
  const reasonError = form.formState.errors.reason?.message;
  const handleSubmit = form.handleSubmit(({ reason }) => {
    reopen.ask({ id: period.id, input: { reason: reason.trim() } });
  });

  if (isReopenBlocked(refusal)) {
    return <PeriodBlockedDialog onClose={onClose} period={label} reason={errorText(refusal)} />;
  }

  return (
    <>
      <ConfirmPasswordDialog {...reopen.dialog} description={t('periodReopen.password')} />
      <Dialog open className={styles.dialog} onOpenChange={onClose}>
        <div className={styles.dialogForm}>
          <DialogHeader>
            <DialogTitle>{t('periodReopen.title')}</DialogTitle>
            <DialogDescription>
              {t('periodReopen.description', { period: label, company })}
            </DialogDescription>
          </DialogHeader>
          <PeriodReadOnlyFields action={t('action.reopen')} period={label} />
          <PeriodReasonField
            isRequired
            errorText={reasonError ? t(reasonError) : undefined}
            placeholder={t('periodReopen.reasonPlaceholder')}
            {...form.register('reason')}
          />
          <Callout title={t('periodReopen.orderTitle')} tone="info">
            {t('periodReopen.orderNote')}
          </Callout>
          {standing ? <Callout title={errorText(standing)} tone="destructive" /> : null}
          <DialogFooter>
            <Button onClick={onClose} type="button" variant="outline">
              {t('action.no')}
            </Button>
            <Button disabled={reopen.dialog.isPending} onClick={handleSubmit} type="button">
              {t('action.reopen')}
            </Button>
          </DialogFooter>
        </div>
      </Dialog>
    </>
  );
};

/**
 * Mở lại 4a: the year has its statements issued and the caller is not CEO, so the shared
 * "Gửi Tổng giám đốc xác nhận" opens instead, with the note line of 4a; the period stays locked.
 */
const PeriodReopenSend = ({
  period,
  onClose,
  onDone,
}: Omit<IPeriodReopenDialogProps, 'onFailed'>) => {
  const { t } = useTranslation('fiscalYear');
  const summaryOf = useSendSummary();
  const errorText = usePeriodErrorText('periodReopen.failed');
  const toastOf = useReopenToast();
  const refresh = useRefreshFiscalYears();
  const reason = useRef('');
  const sendRequest = useReopenRequestSend(period.id);

  return (
    <ApprovalSendDialog
      describeError={errorText}
      note={t('periodReopen.sendNote')}
      onCancel={onClose}
      summary={summaryOf(EApprovalRequestKind.PeriodReopen, getPeriodLabel(period.startDate))}
      onSent={(result: IPeriodReopenResult) => {
        // Figma 752:25597: the toast repeats the reason sent.
        const description = t('notice.reason', { reason: reason.current });
        void refresh().then(() => onDone(result.period, toastOf(result), description));
      }}
      send={async (input) => {
        reason.current = input.reason;
        return sendRequest(input);
      }}
    />
  );
};

/** "Mở lại kỳ" of a row: the dialog of its own, or the send dialog when the CEO must confirm. */
export const PeriodReopenDialog = ({
  period,
  onClose,
  onDone,
  onFailed,
}: IPeriodReopenDialogProps) =>
  period.rights.reopenNeedsApproval ? (
    <PeriodReopenSend onClose={onClose} onDone={onDone} period={period} />
  ) : (
    <PeriodReopenForm onClose={onClose} onDone={onDone} onFailed={onFailed} period={period} />
  );
