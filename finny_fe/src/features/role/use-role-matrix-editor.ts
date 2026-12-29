import { useMemo, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { usePasswordConfirmation } from '@/features/auth';
import { hasOpenDialog, isLeaveAsked, useUnsavedChanges } from '@/lib';

import { saveRoleMatrix } from './api';
import { composeCellKey, dropSentCells, hasErrorText, toggleCell } from './format';
import { usePreviewRoleMatrixMutation, useRoleMatrixQuery } from './hooks';
import { roleKeys } from './queries';

import type {
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
  IRoleMatrixPreview,
  IRoleMatrixSaved,
} from '@finny/shared';

import type { TCellChanges } from './types';

const NO_CHANGES: TCellChanges = new Map();

interface IMatrixDraft {
  changes: TCellChanges;
  /**
   * The version the first of `changes` was switched at. The matrix may be read again under them,
   * after the role is renamed: a save made from the version read then would write over what
   * someone else saved in between, without a word.
   */
  version: number;
}

const NO_DRAFT: IMatrixDraft = { changes: NO_CHANGES, version: 0 };

/**
 * The matrix of one role while it is edited (FIN-01 UC 4.11, steps 2 to 6): the cells switched
 * and not saved, the summary shown before the password, and the save. Cells not saved are asked
 * about when they are left (5a): by `LeaveGuard`, or by the page for another role and "Hủy".
 */
export const useRoleMatrixEditor = (role: ECompanyRole) => {
  const queryClient = useQueryClient();
  const matrixQuery = useRoleMatrixQuery(role);
  const [{ changes, version }, setDraft] = useState(NO_DRAFT);
  const [preview, setPreview] = useState<IRoleMatrixPreview | null>(null);
  const [saved, setSaved] = useState<IRoleMatrixSaved | null>(null);
  const isDirty = changes.size > 0;
  useUnsavedChanges(isDirty);
  const cells = useMemo(
    () =>
      new Map(
        (matrixQuery.data?.cells ?? []).map((cell) => [
          composeCellKey(cell.module, cell.action),
          cell,
        ]),
      ),
    [matrixQuery.data],
  );
  const previewMutation = usePreviewRoleMatrixMutation();
  const save = usePasswordConfirmation({
    mutationFn: saveRoleMatrix,
    onSuccess: (result, { input: sent }) => {
      setSaved(result);
      // A save moves the version by one: cells switched before the matrix is read again start
      // from this save, which is not one of someone else.
      setDraft((draft) => ({
        changes: dropSentCells(draft.changes, sent.changes),
        version: draft.version + 1,
      }));
      void queryClient.invalidateQueries({ queryKey: roleKeys.all });
    },
    // The design has no sentence yet for a refusal of the save itself: the dialog stays.
    onRefusal: () => false,
  });
  const readVersion = matrixQuery.data?.version ?? 0;
  const input = { version, changes: [...changes.values()] };

  return {
    matrixQuery,
    cells,
    changes,
    isDirty,
    saved,
    preview,
    previewError: previewMutation.error,
    isPreviewing: previewMutation.isPending,
    save: { ...save, shouldShowError: hasErrorText(save.dialog.error) },
    toggle: (module: EAuditModule, action: EPermissionAction) => {
      setSaved(null);
      // A summary on its way is of other cells.
      previewMutation.reset();
      setDraft((draft) => ({
        changes: toggleCell(cells, draft.changes, module, action),
        // Versions only go up: the later of the matrix read and of the last save here.
        version: draft.changes.size > 0 ? draft.version : Math.max(draft.version, readVersion),
      }));
    },
    reset: () => {
      previewMutation.reset();
      setDraft((draft) => ({ ...draft, changes: NO_CHANGES }));
    },
    /** Another sentence takes the place of what the last save did. */
    dismissSaved: () => setSaved(null),
    /** Step 5: the summary first, then the password. */
    askToSave: () => {
      setSaved(null);
      previewMutation.mutate(
        { role, input },
        {
          onSuccess: (result) => {
            // Answered late, it opens over nothing else: "Lưu" is there to press again.
            if (hasOpenDialog() || isLeaveAsked()) return;
            setPreview(result);
            save.ask({ role, input });
          },
        },
      );
    },
  };
};
