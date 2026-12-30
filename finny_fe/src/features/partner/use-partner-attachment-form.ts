import { EApiErrorCode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getStandingRefusal, hasErrorCode, useFormLeave } from '@/lib';
import { useToast } from '@mindra-ui';

import { getPartnerErrorText } from './partner-error-text';
import { partnerFileDescriptionFormSchema } from './schemas';
import { useUpdatePartnerAttachmentMutation } from './use-partner-attachments';
import { usePartnerToast } from './use-partner-toast';

import type { IPartnerAttachment } from '@finny/shared';

import type { TPartnerFileDescriptionFormValues, TPartnerFileDescriptionInput } from './schemas';

interface IPartnerAttachmentFormOptions {
  partnerId: string;
  /** The row as it stood when "Sửa" was pressed: the save is refused once somebody changed it. */
  attachment: IPartnerAttachment;
  onClose: () => void;
}

/** "Sửa" of a row of "Tệp đính kèm" (FIN-21 UC-05 A3): "Hủy" asks first once something changed. */
export const usePartnerAttachmentForm = ({
  partnerId,
  attachment: { id, category, note, updatedAt },
  onClose,
}: IPartnerAttachmentFormOptions) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const { showToast } = useToast();
  const form = useForm<TPartnerFileDescriptionFormValues, unknown, TPartnerFileDescriptionInput>({
    resolver: zodResolver(partnerFileDescriptionFormSchema),
    defaultValues: { category: category ?? '', note: note ?? '' },
  });
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose });
  const update = useUpdatePartnerAttachmentMutation(() => {
    leaving.release();
    onClose();
    toast.showFileSaved();
  });
  /** The file was taken off first: the row goes with its boxes, so the corner says why. */
  const tellRemoved = (error: Error): void => {
    if (!hasErrorCode(error, EApiErrorCode.RecordRemoved)) return;
    showToast(getPartnerErrorText(error, 'editFile', t, tCommon), 'destructive');
  };

  return {
    form,
    leaving,
    submit: form.handleSubmit((values) =>
      update.mutate(
        { partnerId, attachmentId: id, input: { ...values, expectedUpdatedAt: updatedAt } },
        { onError: tellRemoved },
      ),
    ),
    isSaving: update.isPending,
    error: getStandingRefusal(form.formState, update.error),
  };
};
