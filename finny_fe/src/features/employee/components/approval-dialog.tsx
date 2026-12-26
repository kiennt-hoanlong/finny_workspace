import { useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { PASSWORD_REFUSAL_CODES, PasswordConfirmationError } from '@/features/auth';
import { formatVnDateTime, hasErrorCode } from '@/lib';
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
  Input,
  Skeleton,
} from '@mindra-ui';

import { approvalFormSchema } from '../schemas';
import {
  useApprovePayrollRequestMutation,
  usePayrollApprovalQuery,
  useRejectPayrollRequestMutation,
} from '../use-payroll-requests';
import { ApprovalCompareTable } from './approval-compare-table';
import styles from './employee.module.css';
import { useRefusalText } from './use-refusal-text';

import type { TApprovalFormValues } from '../schemas';

interface IApprovalDialogProps {
  requestId: string;
  onClose: () => void;
  onDecided: (notice: string) => void;
}

/**
 * "Duyệt đề nghị đổi tài khoản nhận lương" (Figma 736:296659) and the rejection without a reason
 * (739:102177). Approving asks for the password in the dialog (QT-03b); the document opens with
 * TASK-1148, only its name shows.
 */
export const ApprovalDialog = ({ requestId, onClose, onDecided }: IApprovalDialogProps) => {
  const { t } = useTranslation('employee');
  const refusal = useRefusalText();
  const { data: approval, error } = usePayrollApprovalQuery(requestId);
  const approve = useApprovePayrollRequestMutation();
  const reject = useRejectPayrollRequestMutation();
  const form = useForm<TApprovalFormValues>({
    resolver: zodResolver(approvalFormSchema),
    defaultValues: { reason: '', password: '' },
  });
  const [isReasonMissing, setIsReasonMissing] = useState(false);
  const failure = approve.error ?? reject.error ?? error;
  const isPasswordRefused = hasErrorCode(approve.error, ...PASSWORD_REFUSAL_CODES);

  const handleReject = (): void => {
    const reason = form.getValues('reason');
    if (!approval) return;
    if (!reason.trim()) {
      setIsReasonMissing(true);
      return;
    }
    reject.mutate(
      { id: requestId, reason },
      { onSuccess: () => onDecided(t('done.rejected', { code: approval.employee.code })) },
    );
  };
  const handleApprove = (): void => {
    if (!approval) return;
    approve.mutate(
      { id: requestId, password: form.getValues('password') },
      { onSuccess: () => onDecided(t('done.approved', { code: approval.employee.code })) },
    );
  };

  return (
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
          <ApprovalCompareTable approval={approval} />
          {approval.inUseBy ? (
            <Callout title={t('approval.inUse', { code: approval.inUseBy })} tone="warning" />
          ) : null}
          <dl className={cn(styles.pairs, 'mindra-text-sm-regular')}>
            <div className={styles.pair}>
              <dt>{t('approval.submittedBy')}</dt>
              <dd>
                {t('format.sentBy', {
                  name: approval.submittedBy,
                  time: formatVnDateTime(new Date(approval.submittedAt)),
                })}
              </dd>
            </div>
            <div className={styles.pair}>
              <dt>{t('approval.reason')}</dt>
              <dd>{approval.reason}</dd>
            </div>
            <div className={styles.pair}>
              <dt>{t('approval.document')}</dt>
              <dd>{approval.documentName}</dd>
            </div>
          </dl>
          <Callout title={t('approval.checkTitle')} tone="warning">
            {t('approval.checkDetail')}
          </Callout>
          <Field>
            <FieldLabel htmlFor="approval-reason">{t('approval.rejectReason')}</FieldLabel>
            <Input
              aria-invalid={isReasonMissing ? true : undefined}
              id="approval-reason"
              placeholder={t('approval.rejectReasonPlaceholder')}
              {...form.register('reason')}
            />
            {isReasonMissing ? <FieldError>{t('error.REJECT_REASON_REQUIRED')}</FieldError> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="approval-password">{t('approval.password')}</FieldLabel>
            <Input
              autoComplete="current-password"
              id="approval-password"
              type="password"
              {...form.register('password')}
            />
            <p className={cn(styles.note, 'mindra-text-xs-regular')}>
              {t('approval.passwordHint')}
            </p>
          </Field>
          {isPasswordRefused ? (
            <PasswordConfirmationError attemptedAt={approve.submittedAt} error={approve.error} />
          ) : null}
          {failure && !isPasswordRefused ? (
            <Callout title={refusal(failure) ?? ''} tone="destructive" />
          ) : null}
        </div>
      ) : (
        !error && <Skeleton aria-busy="true" className={styles.empty} />
      )}
      <DialogFooter className={styles.dialogFooter}>
        <Button onClick={onClose} type="button" variant="outline">
          {t('action.close')}
        </Button>
        <Button
          disabled={!approval || reject.isPending}
          onClick={handleReject}
          type="button"
          variant="destructive"
        >
          {t('action.reject')}
        </Button>
        <Button disabled={!approval || approve.isPending} onClick={handleApprove} type="button">
          {t('action.approve')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
