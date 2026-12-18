import { useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useToast } from '@mindra-ui';

import { editIndicatorFormSchema } from './form-schemas';
import { choiceOf, toIndicatorChoice } from './format';
import { useSplitCashFlowLineMutation, useUpdateCashFlowLineMutation } from './hooks';
import { isForbidden, isTotalIndicator } from './use-cash-flow-refusal';

import type { ICashFlowLineDetail } from '@finny/shared';

import type { TEditIndicatorFormValues } from './form-schemas';

interface IEditIndicatorSaving {
  /** The box closes once the change is saved. */
  onSaved: () => void;
  /** The user no longer holds "Ghi sổ": the box gives way to "Không có quyền" (K7). */
  onForbidden: () => void;
}

/**
 * Routes 6.2 and 6.3 for the box "Sửa chỉ tiêu", kept above its form: a refusal stays on screen
 * after the line is read again and the form starts over from it (UC 4.14, 4c).
 */
export const useEditIndicatorSaving = ({ onSaved, onForbidden }: IEditIndicatorSaving) => {
  const { t } = useTranslation('cashFlow');
  const { showToast } = useToast();
  const update = useUpdateCashFlowLineMutation();
  const split = useSplitCashFlowLineMutation();
  const handlers = {
    onSuccess: (): void => {
      showToast(t('edit.saved'));
      onSaved();
    },
    onError: (error: Error): void => {
      if (isForbidden(error)) onForbidden();
    },
  };
  return {
    update: (variables: Parameters<typeof update.mutate>[0]): void =>
      update.mutate(variables, handlers),
    split: (variables: Parameters<typeof split.mutate>[0]): void =>
      split.mutate(variables, handlers),
    isSaving: update.isPending || split.isPending,
    error: update.error ?? split.error,
    /** The indicator 6.2 refused as a total line (4b): its code is in the sentence. */
    refusedTotalId: isTotalIndicator(update.error) ? update.variables?.input.indicatorId : null,
  };
};

export type TEditIndicatorSaving = ReturnType<typeof useEditIndicatorSaving>;

/** The parts of the line as they stand, for a form that starts from them. */
const defaultsOf = ({ group }: ICashFlowLineDetail): TEditIndicatorFormValues => ({
  parts: group.parts.map((part) => ({ choice: choiceOf(part), amount: part.amount })),
  reason: '',
});

/**
 * The form of the box (Figma 743:75439, 743:75811). A line never split is changed by 6.2 until
 * "Chia thành nhiều chỉ tiêu" is pressed; a split, or a group split before, goes to 6.3 with every
 * part the group has now, so that a change made meanwhile is refused (`current`).
 */
export const useEditIndicatorForm = (detail: ICashFlowLineDetail, saving: TEditIndicatorSaving) => {
  const wasSplit = detail.group.parts.length > 1;
  const [isSplitting, setIsSplitting] = useState(wasSplit);
  const form = useForm<TEditIndicatorFormValues>({
    resolver: zodResolver(editIndicatorFormSchema(detail.group.amount)),
    defaultValues: defaultsOf(detail),
  });
  const parts = useFieldArray({ control: form.control, name: 'parts' });

  const save = form.handleSubmit(({ parts: values, reason }) => {
    const note = reason === '' ? null : reason;
    const [single] = values;
    if (!isSplitting && !wasSplit && single) {
      saving.update({
        id: detail.id,
        input: { ...toIndicatorChoice(single.choice), version: detail.version, reason: note },
      });
      return;
    }
    saving.split({
      id: detail.id,
      input: {
        current: detail.group.parts.map(({ id, version }) => ({ id, version })),
        parts: values.map(({ choice, amount }) => ({
          ...toIndicatorChoice(choice),
          amount: amount ?? 0,
        })),
        reason: note,
      },
    });
  });

  const startSplit = (): void => {
    setIsSplitting(true);
    parts.append({ choice: '', amount: null });
  };

  return { form, parts, isSplitting, startSplit, save };
};
