import { useState } from 'react';

import {
  EApiErrorCode,
  EAuditModule,
  EPartnerDuplicateSignal,
  EPartnerImportColumn,
  EPartnerImportRowAction,
  EPartnerStatus,
  EPermissionAction,
  normalizePartnerCode,
} from '@finny/shared';

import { useWritePermission } from '@/features/access';
import { hasErrorCode } from '@/lib';

import { useCheckPartnerCodeMutation } from './hooks';

import type { IPartnerDuplicateSuggestion, IPartnerImportPendingRow } from '@finny/shared';

import type { TPartnerImportRowResolver } from './use-partner-import-pending';

/**
 * What a card asks before or instead of sending a choice: the reason to skip, using a partner
 * again (QT-22 g), creating a partner with the tax code of a company of the group (QT-22 d), or
 * the note that only an accountant can use a partner again.
 */
export type TPartnerImportRowPrompt = 'skip' | 'reactivate' | 'internal' | 'blocked';

/** The suggestion of the partner picked, or of the partner it was merged into since. */
const findPicked = (
  suggestions: IPartnerDuplicateSuggestion[],
  id: string | undefined,
): IPartnerDuplicateSuggestion | undefined => {
  if (id === undefined) return undefined;
  return (
    suggestions.find(({ partner }) => partner.id === id) ??
    suggestions.find(({ matchedMerged }) => matchedMerged?.id === id)
  );
};

/**
 * The three buttons of a row waiting for a choice (UC 4.6 step 6, QT-22) and the partner picked
 * among the suggestions: the first one shown until the user picks another (QT-21 d). The
 * suggestions are read again as partners are merged or deleted elsewhere: a partner picked and
 * merged since is followed to the partner it was merged into, and one deleted leaves none
 * picked, so "Dùng đối tác này" never uses a partner the user did not see picked.
 */
export const usePartnerImportRowChoice = (
  row: IPartnerImportPendingRow,
  resolve: TPartnerImportRowResolver,
) => {
  const [selectedId, setSelectedId] = useState(row.suggestions[0]?.partner.id);
  const [prompt, setPrompt] = useState<TPartnerImportRowPrompt | null>(null);
  // The skip dialog tells only why its own reason was not sent, not what failed before it opened.
  const [isSkipFailed, setIsSkipFailed] = useState(false);
  // Choosing needs the right to create partners (QT-19 c); using a partner again, also the right
  // to delete them (QT-19 e).
  const canChoose = useWritePermission(EAuditModule.Fin03, EPermissionAction.Create);
  const canDelete = useWritePermission(EAuditModule.Fin03, EPermissionAction.Delete);
  const canReactivate = canChoose && canDelete;
  const codeCheck = useCheckPartnerCodeMutation();
  const selected = findPicked(row.suggestions, selectedId);
  const internal = row.suggestions.find(
    ({ partner, signals }) =>
      partner.isInternal && signals.includes(EPartnerDuplicateSignal.TaxCode),
  );
  const askReactivate = () => {
    setPrompt(canReactivate ? 'reactivate' : 'blocked');
  };

  const select = (id: string) => {
    setSelectedId(id);
    setPrompt(null);
    codeCheck.reset();
  };

  const sendExisting = (reactivate: boolean) => {
    if (!selected) return;
    const input = { action: EPartnerImportRowAction.UseExisting, partnerId: selected.partner.id };
    resolve(row, reactivate ? { ...input, reactivate } : input, {
      // The partner stopped being used after the page loaded.
      onError: (error) => {
        if (hasErrorCode(error, EApiErrorCode.PartnerInactive)) askReactivate();
      },
    });
  };

  const sendNew = () => {
    setPrompt(null);
    resolve(row, { action: EPartnerImportRowAction.CreateNew });
  };

  /**
   * UC 4.6 6c comes before the question of QT-22 d: a row whose code is taken adds nobody, so
   * nothing is asked about it. With no answer it is asked: the backend checks the code again.
   */
  const askInternal = () => {
    const code = normalizePartnerCode(row.cells[EPartnerImportColumn.Code] ?? '');
    if (code === '') {
      setPrompt('internal');
      return;
    }
    setPrompt(null);
    codeCheck.mutate(code, {
      onSettled: (check) => {
        if (!check?.isTaken) setPrompt('internal');
      },
    });
  };

  return {
    canChoose,
    selected,
    /** The partner picked is no longer suggested: the user picks again. */
    isPickLost: canChoose && selectedId !== undefined && !selected,
    select,
    prompt,
    closePrompt: () => {
      setPrompt(null);
    },
    internal,
    isCheckingCode: codeCheck.isPending,
    /** The code of the row, once "Không phải, tạo mới" found it taken; until the next choice. */
    takenCode: codeCheck.data?.isTaken ? codeCheck.data.code : undefined,
    chooseExisting: () => {
      codeCheck.reset();
      if (selected?.partner.status === EPartnerStatus.Inactive) askReactivate();
      else sendExisting(false);
    },
    reactivate: () => {
      setPrompt(null);
      sendExisting(true);
    },
    chooseNew: () => {
      if (internal) askInternal();
      else sendNew();
    },
    confirmNew: sendNew,
    askSkip: () => {
      codeCheck.reset();
      setIsSkipFailed(false);
      setPrompt('skip');
    },
    isSkipFailed,
    // The dialog stays open until the row is skipped: a failure is told in it, the reason kept.
    skip: (reason: string) => {
      setIsSkipFailed(false);
      resolve(
        row,
        { action: EPartnerImportRowAction.Skip, reason },
        {
          onSuccess: () => {
            setPrompt(null);
          },
          onError: () => {
            setIsSkipFailed(true);
          },
        },
      );
    },
  };
};
