import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { getStandingRefusal, useFormLeave } from '@/lib';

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
  const toast = usePartnerToast();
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

  return {
    form,
    leaving,
    submit: form.handleSubmit((values) =>
      update.mutate({
        partnerId,
        attachmentId: id,
        input: { ...values, expectedUpdatedAt: updatedAt },
      }),
    ),
    isSaving: update.isPending,
    error: getStandingRefusal(form.formState, update.error),
  };
};
