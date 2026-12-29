import { DISCREPANCY_ATTACHMENT_MAX_COUNT, EApiErrorCode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useAttachmentUploads } from '@/features/journal';
import { isDocumentOrWorkbookFile } from '@/features/stored-file';
import { hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import { resolveFormSchema } from './form-schemas';
import { useResolveDiscrepancyMutation, useUploadEvidenceFileMutation } from './hooks';

import type { TResolveFormValues } from './form-schemas';

/** Someone closed the line first, or it is gone: the lists were read again. */
const isOutdatedLine = (error: unknown): boolean =>
  hasErrorCode(error, EApiErrorCode.DiscrepancyAlreadyResolved, EApiErrorCode.DiscrepancyNotFound);

interface IResolveFormOptions {
  /** Any open line of the group the card is about. */
  discrepancyId: string;
  /** "Tính lại số dư từ sổ" with a valid note: the confirmation is asked next. */
  onRecalculate: (note: string) => void;
}

/**
 * The "Xử lý chênh lệch" card (Figma 736:356150): the note, the evidence files and what its two
 * buttons do. The files go with "Đánh dấu đã xử lý" only: a recalculation takes none. A line that
 * someone closed first is told in a toast, since the card no longer shows the form once the lists
 * are read again; any other refusal is `error`, which the card shows.
 */
export const useResolveForm = ({ discrepancyId, onRecalculate }: IResolveFormOptions) => {
  const { t } = useTranslation('reconciliation');
  const { showToast } = useToast();
  const form = useForm<TResolveFormValues>({
    resolver: zodResolver(resolveFormSchema),
    defaultValues: { note: '' },
  });
  const { mutateAsync: uploadEvidence } = useUploadEvidenceFileMutation();
  // One file more than a line takes, or no PDF, photo nor Excel, is left out and told under the
  // list (8d; Bảng 4.13, "Tệp đính kèm").
  const uploads = useAttachmentUploads({
    limit: {
      count: DISCREPANCY_ATTACHMENT_MAX_COUNT,
      message: t('resolve.fileLimit', { count: DISCREPANCY_ATTACHMENT_MAX_COUNT }),
    },
    route: {
      upload: uploadEvidence,
      takes: isDocumentOrWorkbookFile,
      tellRefused: (code, name) => t(`resolve.fileRefused.${code}`, { name }),
    },
  });
  const marking = useResolveDiscrepancyMutation();
  const mark = ({ note }: TResolveFormValues): void => {
    const storedFileIds = uploads.files.map(({ storedFileId }) => storedFileId);
    marking.mutate(
      { discrepancyId, input: { note, storedFileIds } },
      {
        onSuccess: ({ closedCount }) => showToast(t('resolve.marked', { count: closedCount })),
        onError: (error) => {
          if (isOutdatedLine(error)) showToast(t('resolve.outdated'), 'destructive');
        },
      },
    );
  };

  return {
    form,
    uploads,
    mark: form.handleSubmit(mark),
    recalculate: form.handleSubmit(({ note }) => onRecalculate(note)),
    isMarking: marking.isPending,
    error: isOutdatedLine(marking.error) ? null : marking.error,
  };
};
