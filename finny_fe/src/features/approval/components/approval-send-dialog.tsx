import { useState } from 'react';

import { APPROVAL_REASON_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getLostFile, getUploadRefusal } from '@/features/stored-file';
import { getStandingRefusal, useFocusAfterSend } from '@/lib';
import {
  Button,
  Callout,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { findApprovalErrorText } from '../approval-error-text';
import { useApprovalSendMutation } from '../hooks';
import { approvalReasonSchema } from '../schemas';
import { ApprovalEvidenceField } from './approval-evidence-field';
import { ApprovalTextField } from './approval-text-field';
import styles from './approval.module.css';

import type { TApprovalReasonValues } from '../schemas';
import type { TApprovalSend } from '../types';

interface IApprovalSendDialogProps<TData> {
  /** What the system fills in: "Thêm nguồn tiền TCB-HL của Hoàn Long". */
  summary: string;
  /** The line of the kind of change: "Nguồn tiền chưa dùng được cho tới khi Tổng giám đốc xác nhận". */
  note?: string;
  /** What the module points out but lets through, e.g. 3f and 3k of a new cash source. */
  warnings?: string[];
  /** The change of the module, given the reason and the ids of the evidence files. */
  send: TApprovalSend<TData>;
  /** The sentence of a refusal of the module (3a, 1a, 1c, 1d…). */
  describeError: (error: unknown) => string;
  onSent: (data: TData) => void;
  /** "Không" or Esc: closes at once, even with a reason typed (kiểm thêm #7). */
  onCancel: () => void;
}

/**
 * "Gửi Tổng giám đốc xác nhận" (FIN-21 4.9 bước 2; Figma 739:23614 with the reason of issue #17):
 * one dialog for every change that waits for the CEO. The reason sits above the evidence files;
 * "Không" and "Gửi". Lives only while it is open, with what was typed in it.
 */
export const ApprovalSendDialog = <TData,>({
  summary,
  note,
  warnings = [],
  send,
  describeError,
  onSent,
  onCancel,
}: IApprovalSendDialogProps<TData>) => {
  const { t } = useTranslation('approval');
  const [files, setFiles] = useState<File[]>([]);
  const { register, handleSubmit, formState } = useForm<TApprovalReasonValues>({
    resolver: zodResolver(approvalReasonSchema),
    defaultValues: { reason: '' },
  });
  const { mutate, isPending, error } = useApprovalSendMutation(send, onSent);
  const reasonError = formState.errors.reason?.message;
  // A file the store refused is the dialog's own matter; any other refusal is the module's.
  const describeFailure = (): string | null => {
    const upload = getUploadRefusal(error);
    // Told under the files, with the way to pick them again.
    if (error === null || upload?.kind === 'connectionLost') return null;
    if (upload?.kind === 'tooLarge') {
      return t('error.evidenceTooLarge', { name: upload.fileName ?? '' });
    }
    return findApprovalErrorText(error, t) ?? describeError(error);
  };
  const refusal = getStandingRefusal(formState, describeFailure());
  useFocusAfterSend(isPending);

  return (
    <Dialog open className={styles.dialog} onOpenChange={onCancel}>
      <form
        noValidate
        className={styles.dialogForm}
        onSubmit={handleSubmit(({ reason }) => mutate({ reason, files }))}
      >
        <DialogHeader>
          <DialogTitle>{t('send.title')}</DialogTitle>
          <DialogDescription>{summary}</DialogDescription>
        </DialogHeader>
        {warnings.map((warning) => (
          <Callout key={warning} title={warning} tone="warning" />
        ))}
        <ApprovalTextField
          isRequired
          cutNote={t('send.reasonCut')}
          errorText={reasonError ? t(reasonError) : undefined}
          id="approval-reason"
          label={t('send.reason')}
          maxLength={APPROVAL_REASON_MAX_LENGTH}
          {...register('reason')}
        />
        <ApprovalEvidenceField files={files} lostFile={getLostFile(error)} onChange={setFiles} />
        {note ? <p className={cn(styles.muted, 'mindra-text-xs-regular')}>{note}</p> : null}
        {refusal ? <Callout title={refusal} tone="destructive" /> : null}
        <DialogFooter>
          <Button onClick={onCancel} type="button" variant="outline">
            {t('action.no')}
          </Button>
          <Button disabled={isPending} type="submit">
            {t('action.send')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
};
