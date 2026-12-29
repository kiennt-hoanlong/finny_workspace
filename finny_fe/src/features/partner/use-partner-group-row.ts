import { useEffect, useRef, useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { getStandingRefusal, hasErrorCode, useFormLeave } from '@/lib';

import { partnerGroupFormSchema } from './schemas';
import { useCreatePartnerGroupMutation, useUpdatePartnerGroupMutation } from './use-partner-groups';
import { usePartnerToast } from './use-partner-toast';

import type { IPartnerGroup } from '@finny/shared';
import type { RefObject } from 'react';

import type { TPartnerGroupFormInput, TPartnerGroupFormValues } from './schemas';

interface IOpenRow {
  /** The group to rename; `null` for a new one. */
  group: IPartnerGroup | null;
  /** The button that opened the row takes the focus back when the row goes. */
  opener: HTMLElement;
}

const EMPTY_GROUP: TPartnerGroupFormValues = { code: '', name: '' };

/**
 * The row of dialog "Nhóm đối tác" that adds a group or renames one, opened by "Thêm" and by "Sửa"
 * (UC 4.1 step 8). Whatever takes the row away goes through `leave`: it asks first once something
 * was typed (MSG-CHUNG-37). `addButton` takes the focus when the button that opened the row is gone.
 */
export const usePartnerGroupRow = (addButton: RefObject<HTMLButtonElement | null>) => {
  const toast = usePartnerToast();
  const [row, setRow] = useState<IOpenRow | null>(null);
  /** What "Vẫn rời đi" goes on with. */
  const [nextStep, setNextStep] = useState<(() => void) | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const form = useForm<TPartnerGroupFormValues, unknown, TPartnerGroupFormInput>({
    resolver: zodResolver(partnerGroupFormSchema),
    defaultValues: EMPTY_GROUP,
  });
  const { isDirty } = form.formState;
  const leaving = useFormLeave({ isDirty, onClose: () => nextStep?.() });

  const close = (): void => {
    form.reset(EMPTY_GROUP);
    setRow(null);
  };
  const creation = useCreatePartnerGroupMutation((added) => {
    close();
    toast.showGroupAdded(added);
  });
  const update = useUpdatePartnerGroupMutation((saved) => {
    close();
    toast.showGroupSaved(saved);
  });
  const isSaving = creation.isPending || update.isPending;

  useEffect(() => {
    if (row) opener.current = row.opener;
    // The buttons are disabled until the save is over.
    if (row || isSaving || !opener.current) return;
    (opener.current.isConnected ? opener.current : addButton.current)?.focus();
    opener.current = null;
  }, [addButton, isSaving, row]);

  const leave = (step: () => void): void => {
    if (!isDirty) {
      step();
      return;
    }
    setNextStep(() => step);
    leaving.requestClose();
  };

  const open = (next: IOpenRow): void =>
    leave(() => {
      creation.reset();
      update.reset();
      form.reset(next.group ? { code: next.group.code, name: next.group.name } : EMPTY_GROUP);
      setRow(next);
    });

  const save = ({ code, name }: TPartnerGroupFormInput): void => {
    if (row?.group) {
      const { id, updatedAt } = row.group;
      update.mutate({ id, input: { name, expectedUpdatedAt: updatedAt } });
      return;
    }
    creation.mutate(
      { code, name },
      {
        onError: (error) => {
          if (!hasErrorCode(error, EApiErrorCode.PartnerGroupCodeTaken)) return;
          form.setError(
            'code',
            { type: 'server', message: 'partner:group.error.codeTaken' },
            { shouldFocus: true },
          );
        },
      },
    );
  };

  const failure = creation.error ?? update.error;
  // The code box tells of a code already taken.
  const unexplained = hasErrorCode(failure, EApiErrorCode.PartnerGroupCodeTaken) ? null : failure;

  /**
   * A group was deleted, and the button that held the focus with it. Its row, when open, goes
   * without asking; another one keeps what was typed, and takes the cursor.
   */
  const settleDeleted = (group: IPartnerGroup): void => {
    if (row?.group?.id === group.id) close();
    else if (row) form.setFocus(row.group ? 'name' : 'code');
    else addButton.current?.focus();
  };

  return {
    row,
    form,
    open,
    leave,
    cancel: () => leave(close),
    settleDeleted,
    submit: form.handleSubmit(save),
    isSaving,
    error: getStandingRefusal(form.formState, unexplained),
    question: leaving.question,
  };
};

export type TPartnerGroupRow = ReturnType<typeof usePartnerGroupRow>;
