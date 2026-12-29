import { useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { flushSync } from 'react-dom';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getStandingRefusal } from '@/lib';
import { useToast } from '@mindra-ui';

import { EMPTY_PART, hasTypedChange, isSplitLine, openingParts } from './edit-values';
import { editIndicatorFormSchema } from './form-schemas';
import { choiceOf, toIndicatorChoice } from './format';
import { useSplitCashFlowLineMutation, useUpdateCashFlowLineMutation } from './hooks';
import { isForbidden, isTotalIndicator } from './use-cash-flow-refusal';

import type { ICashFlowLineDetail } from '@finny/shared';

import type { TEditIndicatorFormValues } from './form-schemas';

interface IEditIndicatorSaving {
  /** The change is saved and told: the box closes. */
  onSaved: () => void;
  /** The user no longer holds "Ghi sổ": the box gives way to "Không có quyền" (K7). */
  onForbidden: () => void;
}

/** Routes 6.2 and 6.3 for the box "Sửa chỉ tiêu". */
const useEditIndicatorSaving = ({ onSaved, onForbidden }: IEditIndicatorSaving) => {
  const { t } = useTranslation('cashFlow');
  const { showToast } = useToast();
  const handleDone = (): void => {
    showToast(t('edit.saved'));
    onSaved();
  };
  const update = useUpdateCashFlowLineMutation({ onDone: handleDone });
  const split = useSplitCashFlowLineMutation({ onDone: handleDone });
  const handlers = {
    onError: (error: Error): void => {
      if (isForbidden(error)) onForbidden();
    },
  };
  return {
    // A line refused whole and then split, or the other way round: the last refusal stands alone.
    update: (variables: Parameters<typeof update.mutate>[0]): void => {
      split.reset();
      update.mutate(variables, handlers);
    },
    split: (variables: Parameters<typeof split.mutate>[0]): void => {
      update.reset();
      split.mutate(variables, handlers);
    },
    isSaving: update.isPending || split.isPending,
    error: update.error ?? split.error,
    /** The indicator 6.2 refused as a total line (4b): its code is in the sentence. */
    refusedTotalId: isTotalIndicator(update.error) ? update.variables?.input.indicatorId : null,
  };
};

interface IEditIndicatorOptions extends IEditIndicatorSaving {
  detail: ICashFlowLineDetail;
}

/**
 * The form of the box (Figma 1665:234292, 1665:234397). A line never split is changed by 6.2 until
 * "Chia thành nhiều chỉ tiêu" is pressed; a split, or a line split before, goes to 6.3 with every
 * part the line had. What was typed stays when the line is read again: a change someone else made
 * meanwhile is refused at each "Lưu" (4c), never written over.
 */
export const useEditIndicatorForm = ({ detail, ...options }: IEditIndicatorOptions) => {
  const saving = useEditIndicatorSaving(options);
  const [line] = useState(detail);
  const lineAmount = line.group.amount;
  const wasSplit = isSplitLine(line);
  const [isSplitting, setIsSplitting] = useState(wasSplit);
  const form = useForm<TEditIndicatorFormValues>({
    resolver: zodResolver(editIndicatorFormSchema(lineAmount)),
    defaultValues: { parts: openingParts(line), reason: '' },
  });
  const { control, formState } = form;
  const parts = useFieldArray({ control, name: 'parts' });
  const [partValues, reasonValue] = useWatch({ control, name: ['parts', 'reason'] });

  const save = form.handleSubmit(({ parts: values, reason }) => {
    const note = reason === '' ? null : reason;
    const [single] = values;
    if (!isSplitting && !wasSplit && single) {
      saving.update({
        id: line.id,
        input: { ...toIndicatorChoice(single.choice), version: line.version, reason: note },
      });
      return;
    }
    saving.split({
      id: line.id,
      input: {
        current: line.group.parts.map(({ id, version }) => ({ id, version })),
        parts: values.map(({ choice, amount }) => ({
          ...toIndicatorChoice(choice),
          amount: amount ?? 0,
        })),
        reason: note,
      },
    });
  });

  /** The first part goes on with the indicator chosen, else with the one the line has. */
  const startSplit = (): void => {
    if (form.getValues('parts.0.choice') === '') {
      form.setValue('parts.0.choice', choiceOf(line), { shouldValidate: formState.isSubmitted });
    }
    setIsSplitting(true);
    parts.append(EMPTY_PART);
  };

  /** One part left: the box is back to one indicator for the whole line (bước 3). */
  const endSplit = (choice: string): void => {
    // The indicator the line has is not a new one: it is still to be chosen.
    const isNew = wasSplit || choice !== choiceOf(line);
    parts.replace([{ choice: isNew ? choice : '', amount: lineAmount }]);
    setIsSplitting(false);
  };

  const removePart = (index: number): void => {
    const rest = form.getValues('parts').filter((_part, at) => at !== index);
    // On screen before the focus moves: the button pressed goes with its part, and the part that
    // takes its place gets the focus.
    flushSync(() => {
      if (rest.length > 1) parts.remove(index);
      else endSplit(rest[0]?.choice ?? '');
    });
    // Checked again as a whole: the errors do not move up with the parts.
    if (rest.length > 1 && form.formState.isSubmitted) void form.trigger();
    form.setFocus(`parts.${Math.min(index, rest.length - 1)}.choice`);
  };

  return {
    form,
    parts: parts.fields,
    lineAmount,
    isSplitting,
    isDirty: hasTypedChange({
      line,
      isSplitting,
      values: { parts: partValues, reason: reasonValue },
    }),
    startSplit,
    addPart: (): void => parts.append(EMPTY_PART),
    removePart,
    save,
    isSaving: saving.isSaving,
    error: getStandingRefusal(formState, saving.error),
    refusedTotalId: saving.refusedTotalId,
  };
};

export type TEditIndicatorForm = ReturnType<typeof useEditIndicatorForm>;
