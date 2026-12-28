import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useMutation } from '@tanstack/react-query';
import { useBeforeUnload, useBlocker } from 'react-router';

import { ApiError, hasErrorCode, useUnsavedChanges } from '@/lib';

import { applyPolicyYear, updatePolicyChoice } from './api';
import { useRefreshAccountingPolicy, useRegulationOptionsQuery } from './hooks';
import { composeApplyInput, composeShownChoices, keepDraft, NO_DRAFTS } from './policy-drafts';

import type {
  EAccountingPolicyKey,
  IAccountingPolicyYear,
  IPolicyChoiceInput,
} from '@finny/shared';

interface IPolicyYearEditorOptions {
  onApplied: () => void;
  /** One choice of an applied year is saved. */
  onSaved: (key: EAccountingPolicyKey) => void;
}

/** The choice in the dialog, with the version it had when "Sửa" was pressed (2.3 dòng 6). */
interface IEditedChoice {
  key: EAccountingPolicyKey;
  /** `null`: the year was not applied then. */
  updatedAt: string | null;
}

interface ISaveChoiceInput extends IEditedChoice {
  fiscalYearId: string;
  input: IPolicyChoiceInput;
}

/** The dialog showed a suggestion, and someone applied the year since: there is no version to send. */
const saveChoice = async ({ fiscalYearId, key, updatedAt, input }: ISaveChoiceInput) => {
  if (updatedAt === null) {
    throw new ApiError(409, 'The year was applied after the choice was read', {
      code: EApiErrorCode.PolicyYearAlreadyApplied,
    });
  }
  return updatePolicyChoice({
    fiscalYearId,
    key,
    input: { ...input, expectedUpdatedAt: updatedAt },
  });
};

/**
 * The choices of one year while they are edited (Lựa chọn bước 3 to 5). Until the year is applied,
 * "Lưu" of the dialog keeps the value on the screen only, and leaving with one kept is asked first
 * (MSG-CHUNG-37). Once applied, each choice is saved on its own, unless an entry locked them (5b). The
 * year may be read again while the dialog is open: what is sent stays the version it was opened on.
 */
export const usePolicyYearEditor = (
  data: IAccountingPolicyYear,
  { onApplied, onSaved }: IPolicyYearEditorOptions,
) => {
  const { fiscalYearId, isApplied } = data;
  const refresh = useRefreshAccountingPolicy();
  const regulations = useRegulationOptionsQuery();
  const [drafts, setDrafts] = useState(NO_DRAFTS);
  const [edited, setEdited] = useState<IEditedChoice | null>(null);
  const [isLockTold, setIsLockTold] = useState(false);
  const isDirty = !isApplied && drafts.size > 0;
  useUnsavedChanges(isDirty);
  const blocker = useBlocker(isDirty);
  useBeforeUnload((event) => {
    if (isDirty) event.preventDefault();
  });

  const choices = isApplied
    ? data.choices
    : composeShownChoices(data.choices, drafts, regulations.data ?? []);
  const apply = useMutation({
    mutationFn: applyPolicyYear,
    onSuccess: async () => {
      await refresh();
      setDrafts(NO_DRAFTS);
      onApplied();
    },
  });
  const update = useMutation({
    mutationFn: saveChoice,
    onSuccess: async (_saved, { key }) => {
      await refresh();
      setEdited(null);
      onSaved(key);
    },
    // 5b came while the dialog was open: every "Sửa" says so once it is closed.
    onError: (error) => {
      if (hasErrorCode(error, EApiErrorCode.PolicyYearLocked)) void refresh();
    },
  });

  return {
    choices,
    editing: choices.find(({ key }) => key === edited?.key) ?? null,
    isLockTold,
    leaveQuestion: {
      isOpen: blocker.state === 'blocked',
      onStay: () => blocker.reset?.(),
      onLeave: () => blocker.proceed?.(),
    },
    apply: {
      error: apply.error,
      isPending: apply.isPending,
      send: () => apply.mutate({ fiscalYearId, input: composeApplyInput(choices) }),
    },
    update: { error: update.error, isPending: update.isPending },
    edit: (key: EAccountingPolicyKey) => {
      const choice = choices.find((item) => item.key === key);
      const isLocked = choice?.isLocked ?? false;
      setIsLockTold(isLocked);
      if (choice && !isLocked) {
        update.reset();
        setEdited({ key, updatedAt: choice.updatedAt });
      }
    },
    cancel: () => setEdited(null),
    save: (key: EAccountingPolicyKey, input: IPolicyChoiceInput) => {
      if (isApplied) {
        update.mutate({ fiscalYearId, key, updatedAt: edited?.updatedAt ?? null, input });
        return;
      }
      const suggested = data.choices.find((choice) => choice.key === key);
      if (suggested) setDrafts((current) => keepDraft(current, suggested, input));
      apply.reset();
      setEdited(null);
    },
  };
};
