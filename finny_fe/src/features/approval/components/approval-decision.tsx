import { useState } from 'react';

import { EApprovalRequestStatus } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ConfirmPasswordDialog } from '@/features/auth';
import { getStandingRefusal } from '@/lib';
import { Button, Callout, useToast } from '@mindra-ui';

import {
  useApproveApproval,
  useRejectApprovalMutation,
  useWithdrawApprovalMutation,
} from '../hooks';
import { approvalNoteSchema } from '../schemas';
import { useApprovalErrorText } from '../use-approval-error-text';
import { ApprovalTextField } from './approval-text-field';
import styles from './approval.module.css';
import { ConfirmQuestionDialog } from './confirm-question-dialog';

import type { IApprovalRequest } from '@finny/shared';

import type { TApprovalNoteValues } from '../schemas';

type TQuestion = 'approve' | 'withdraw' | null;

/**
 * What the viewer may do on a waiting request (FIN-21 4.9 bước 6, 4a, 6b, 6e): the decider gives
 * a note and confirms or rejects, the requester withdraws. A confirm is asked twice, then the
 * password (FIN-02 mục 2.3 dòng 13). A refusal shows above the buttons, which stay (issue #24).
 */
export const ApprovalDecision = ({ request }: { request: IApprovalRequest }) => {
  const { t } = useTranslation('approval');
  const { showToast } = useToast();
  const errorText = useApprovalErrorText(request.kind);
  const [question, setQuestion] = useState<TQuestion>(null);
  const approve = useApproveApproval(() => showToast(t('notice.approved')));
  const reject = useRejectApprovalMutation(() => showToast(t('notice.rejected')));
  const withdraw = useWithdrawApprovalMutation(() => {
    setQuestion(null);
    showToast(t('notice.withdrawn'));
  });
  const { register, handleSubmit, formState } = useForm<TApprovalNoteValues>({
    resolver: zodResolver(approvalNoteSchema),
    defaultValues: { note: '' },
  });
  const noteError = formState.errors.note?.message;
  const approveRefusal = approve.dialog.isOpen ? null : approve.dialog.error;
  const refusal = approveRefusal ?? getStandingRefusal(formState, reject.error);

  if (request.status !== EApprovalRequestStatus.Pending) return null;
  if (request.isCompanyInactive) {
    return (
      <Callout
        title={t('error.APPROVAL_COMPANY_INACTIVE', { company: request.company?.name ?? '' })}
        tone="destructive"
      />
    );
  }

  const handleApprove = (): void => {
    setQuestion(null);
    reject.reset();
    approve.ask(request.id);
  };

  return (
    <>
      {request.rights.canDecide ? (
        <form
          noValidate
          className={styles.dialogForm}
          onSubmit={handleSubmit(({ note }) => reject.mutate({ id: request.id, note }))}
        >
          <ApprovalTextField
            errorText={noteError ? t(noteError) : undefined}
            id="approval-note"
            isRequired={noteError !== undefined}
            label={t('detail.note')}
            placeholder={t('detail.notePlaceholder')}
            {...register('note')}
          />
          {refusal ? <Callout title={errorText(refusal)} tone="destructive" /> : null}
          <div className={styles.decisionButtons}>
            <Button disabled={reject.isPending} type="submit" variant="destructive">
              {t('action.reject')}
            </Button>
            <Button onClick={() => setQuestion('approve')} type="button">
              {t('action.approve')}
            </Button>
          </div>
        </form>
      ) : null}
      {request.rights.canWithdraw ? (
        <div className={styles.decisionButtons}>
          <Button onClick={() => setQuestion('withdraw')} variant="outline">
            {t('action.withdraw')}
          </Button>
        </div>
      ) : null}
      <ConfirmQuestionDialog
        confirmLabel={t('action.approve')}
        consequence={t('dialog.approveConsequence')}
        isOpen={question === 'approve'}
        onCancel={() => setQuestion(null)}
        onConfirm={handleApprove}
        question={t('dialog.approveQuestion')}
      />
      <ConfirmQuestionDialog
        isDestructive
        confirmLabel={t('action.withdraw')}
        consequence={t('dialog.withdrawConsequence')}
        errorText={withdraw.error ? errorText(withdraw.error) : null}
        isOpen={question === 'withdraw'}
        isPending={withdraw.isPending}
        onCancel={() => setQuestion(null)}
        onConfirm={() => withdraw.mutate(request.id)}
        question={t('dialog.withdrawQuestion')}
      />
      <ConfirmPasswordDialog {...approve.dialog} description={t('detail.password')} />
    </>
  );
};
