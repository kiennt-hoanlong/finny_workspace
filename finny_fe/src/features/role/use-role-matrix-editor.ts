import { useMemo, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { useBlocker } from 'react-router';

import { usePasswordConfirmation } from '@/features/auth';
import { useUnsavedChanges } from '@/lib';

import { saveRoleMatrix } from './api';
import { composeCellKey, hasErrorText, toggleCell } from './format';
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

/**
 * The matrix of one role while it is edited (FIN-01 UC 4.11, steps 2 to 6): the cells switched
 * and not saved, the summary shown before the password, the save, and the question of 5a when
 * the user leaves with cells not saved.
 */
export const useRoleMatrixEditor = (role: ECompanyRole) => {
  const queryClient = useQueryClient();
  const matrixQuery = useRoleMatrixQuery(role);
  const [changes, setChanges] = useState<TCellChanges>(NO_CHANGES);
  const [preview, setPreview] = useState<IRoleMatrixPreview | null>(null);
  const [saved, setSaved] = useState<IRoleMatrixSaved | null>(null);
  const isDirty = changes.size > 0;
  useUnsavedChanges(isDirty);
  const blocker = useBlocker(isDirty);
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
    onSuccess: (result) => {
      setSaved(result);
      setChanges(NO_CHANGES);
      void queryClient.invalidateQueries({ queryKey: roleKeys.all });
    },
    // The design has no sentence yet for a refusal of the save itself: the dialog stays.
    onRefusal: () => false,
  });
  const input = { version: matrixQuery.data?.version ?? 0, changes: [...changes.values()] };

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
    blocker,
    toggle: (module: EAuditModule, action: EPermissionAction) => {
      setSaved(null);
      setChanges((current) => toggleCell(cells, current, module, action));
    },
    reset: () => setChanges(NO_CHANGES),
    /** Step 5: the summary first, then the password. */
    askToSave: () => {
      setSaved(null);
      previewMutation.mutate(
        { role, input },
        {
          onSuccess: (result) => {
            setPreview(result);
            save.ask({ role, input });
          },
        },
      );
    },
  };
};
