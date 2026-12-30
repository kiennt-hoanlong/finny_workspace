import { useState } from 'react';

import { EApiErrorCode, PAYROLL_REJECT_REASON_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ConfirmPasswordDialog } from '@/features/auth';
import { hasErrorCode } from '@/lib';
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
  LimitedInput,
  Skeleton,
} from '@mindra-ui';

import { approvalFormSchema } from '../schemas';
import { usePayrollApproval } from '../use-payroll-approval';
import { usePayrollApprovalQuery, useRejectPayrollRequestMutation } from '../use-payroll-requests';
import { ApprovalDetails } from './approval-details';
import styles from './employee.module.css';
import { useRefusalText } from './use-refusal-text';

import type { TApprovalFormValues } from '../schemas';

interface IApprovalDialogProps {
  requestId: string;
  onClose: () => void;
  onDecided: (notice: string) => void;
}

/**
 * "Xác nhận đề nghị đổi tài khoản nhận lương" (confirming steps 2 to 4, Figma 736:296659) and the
 * rejection without a reason (739:102177). "Xác nhận" asks for the password once the request can
 * still be confirmed; an owner whose account is locked leaves only "Từ chối" (D3g).
 */
export const ApprovalDialog = ({ requestId, onClose, onDecided }: IApprovalDialogProps) => {
  const { t } = useTranslation(['employee', 'common']);
  const refusal = useRefusalText();
  const { data: approval, error } = usePayrollApprovalQuery(requestId);
  const decided = (key: string): void => {
    if (!approval) return;
    const kind = t(`pending.kind.${approval.kind}`);
    onDecided(t(key, { kind, code: approval.employee.code }));
  };
  const approve = usePayrollApproval({ requestId, onApproved: () => decided('done.approved') });
  const reject = useRejectPayrollRequestMutation();
  const form = useForm<TApprovalFormValues>({
    resolver: zodResolver(approvalFormSchema),
    defaultValues: { reason: '' },
  });
  const [isReasonMissing, setIsReasonMissing] = useState(false);
  const failure = reject.error ?? approve.error ?? error;
  // D3c names the company of the record (MSG-CHUNG-08), whichever company is being worked at.
  const failureText = hasErrorCode(failure, EApiErrorCode.CompanyInactive)
    ? t('approval.companyInactive', { company: approval?.company.name })
    : refusal(failure);

  const handleReject = (): void => {
    approve.reset();
    const reason = form.getValues('reason').trim();
    setIsReasonMissing(!reason);
    if (!reason) return;
    reject.mutate({ id: requestId, reason }, { onSuccess: () => decided('done.rejected') });
  };
  const handleApprove = (): void => {
    reject.reset();
    approve.start();
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={onClose}>
        <DialogHeader>
          <DialogTitle>{t('approval.title')}</DialogTitle>
          {approval ? (
            <DialogDescription>
              {t('approval.description', {
                code: approval.employee.code,
                name: approval.employee.name,
                company: `${approval.company.code} · ${approval.company.name}`,
              })}
            </DialogDescription>
          ) : null}
        </DialogHeader>
        {approval ? (
          <div className={styles.dialogBody}>
            <ApprovalDetails approval={approval} />
            {approval.isOwnerLocked ? (
              <Callout title={t('error.PAYROLL_OWNER_LOCKED')} tone="warning" />
            ) : null}
            <Field data-invalid={isReasonMissing}>
              <FieldLabel htmlFor="approval-reason">{t('approval.rejectReason')}</FieldLabel>
              <LimitedInput
                aria-invalid={isReasonMissing ? true : undefined}
                id="approval-reason"
                maxLength={PAYROLL_REJECT_REASON_MAX_LENGTH}
                placeholder={t('approval.rejectReasonPlaceholder')}
                cutNote={t('common:input.cut', {
                  field: t('approval.rejectReason'),
                  max: PAYROLL_REJECT_REASON_MAX_LENGTH,
                })}
                {...form.register('reason')}
              />
              <p className={cn(styles.note, 'mindra-text-xs-regular')}>
                {t('approval.reasonHint')}
              </p>
              {isReasonMissing ? (
                <FieldError>{t('error.REJECT_REASON_REQUIRED')}</FieldError>
              ) : null}
            </Field>
          </div>
        ) : (
          !error && <Skeleton aria-busy="true" className={styles.empty} />
        )}
        {failureText ? <Callout title={failureText} tone="destructive" /> : null}
        <DialogFooter className={styles.dialogFooter}>
          <Button onClick={onClose} type="button" variant="outline">
            {t('action.no')}
          </Button>
          <Button
            disabled={!approval || reject.isPending}
            onClick={handleReject}
            type="button"
            variant="destructive"
          >
            {t('action.reject')}
          </Button>
          {approval && !approval.isOwnerLocked ? (
            <Button disabled={approve.isPending} onClick={handleApprove} type="button">
              {t('action.approve')}
            </Button>
          ) : null}
        </DialogFooter>
      </Dialog>
      <ConfirmPasswordDialog {...approve.passwordDialog} />
    </>
  );
};
