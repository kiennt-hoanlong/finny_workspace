import { useMemo } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { hasErrorCode, useFormLeave } from '@/lib';

import { createPartnerCodeChangeFormSchema } from './schemas';
import { useCreatePartnerCodeChangeMutation } from './use-partner-code-changes';

import type { IPartner, IPartnerCodeChange } from '@finny/shared';

import type { TPartnerCodeChangeFormInput, TPartnerCodeChangeFormValues } from './schemas';

interface IPartnerCodeChangeFormOptions {
  partner: Pick<IPartner, 'id' | 'code'>;
  /** The request was created and waits for approval. */
  onSent: (change: IPartnerCodeChange) => void;
  /** The form was left, nothing sent from it any more. */
  onDismiss: () => void;
}

/**
 * The send dialog of design 4.10: its two boxes, and what "Gửi duyệt" does. A code the server
 * refuses is told at the code box (UC 4.10 3a); any other failure is `error`, which the dialog
 * explains.
 */
export const usePartnerCodeChangeForm = ({
  partner,
  onSent,
  onDismiss,
}: IPartnerCodeChangeFormOptions) => {
  const resolver = useMemo(
    () => zodResolver(createPartnerCodeChangeFormSchema(partner.code)),
    [partner.code],
  );
  const form = useForm<TPartnerCodeChangeFormValues, unknown, TPartnerCodeChangeFormInput>({
    resolver,
    defaultValues: { newCode: '', reason: '' },
  });
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose: onDismiss });
  const creation = useCreatePartnerCodeChangeMutation();

  const send = (input: TPartnerCodeChangeFormInput): void => {
    creation.mutate(
      { id: partner.id, input },
      {
        onSuccess: (change) => {
          // The page of the request opens: nothing is unsaved any more.
          leaving.release();
          onSent(change);
        },
        onError: (error) => {
          if (!hasErrorCode(error, EApiErrorCode.PartnerCodeTaken)) return;
          form.setError(
            'newCode',
            { type: 'server', message: 'partner:codeChange.dialog.error.codeTaken' },
            { shouldFocus: true },
          );
        },
      },
    );
  };

  return {
    form,
    leaving,
    submit: form.handleSubmit(send),
    isSending: creation.isPending,
    error: hasErrorCode(creation.error, EApiErrorCode.PartnerCodeTaken) ? null : creation.error,
  };
};
