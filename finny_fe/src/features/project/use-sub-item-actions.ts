import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useToast } from '@mindra-ui';

import { useSubItemStatusMutation } from './hooks';
import { useProjectErrorText } from './use-project-error-text';

import type { IProjectSubItem } from '@finny/shared';

import type { TSubItemAction } from './project-view';

/** The dialog open over the sub items of a project. */
export type TSubItemDialog =
  { kind: 'add' } | { kind: 'edit' | 'deactivate' | 'delete'; subItem: IProjectSubItem } | null;

/**
 * The actions on the sub items of one project. The page stays on the project and selects the row
 * written (QT-93 a, b); "Dùng lại" asks nothing (bước 4) and says a refusal in the corner.
 */
export const useSubItemActions = (projectId: string) => {
  const { t } = useTranslation('project');
  const { showToast } = useToast();
  const errorText = useProjectErrorText();
  const [dialog, setDialog] = useState<TSubItemDialog>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const reactivate = useSubItemStatusMutation(() => undefined);

  const finish = (notice: string, selected: string | null): void => {
    setDialog(null);
    setSelectedId(selected);
    showToast(notice);
  };

  const run = (action: TSubItemAction, subItem: IProjectSubItem): void => {
    if (action === 'reactivate') {
      reactivate.mutate(
        { projectId, subItemId: subItem.id, action },
        {
          onSuccess: (saved) =>
            finish(t('notice.subItemReactivated', { name: saved.name }), saved.id),
          onError: (error) => showToast(errorText(error), 'destructive'),
        },
      );
      return;
    }
    setDialog({ kind: action, subItem });
  };

  return {
    dialog,
    selectedId,
    isPending: reactivate.isPending,
    openAdd: () => setDialog({ kind: 'add' }),
    close: () => setDialog(null),
    finish,
    run,
  };
};
