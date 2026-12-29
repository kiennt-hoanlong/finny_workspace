import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useOpenDialog } from '@/lib';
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
  const opened = useOpenDialog<NonNullable<TSubItemDialog>>();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const reactivate = useSubItemStatusMutation(() => undefined);

  const finish = (notice: string, selected: string | null): void => {
    showToast(notice);
    if (opened.finish()) setSelectedId(selected);
  };

  const run = (action: TSubItemAction, subItem: IProjectSubItem): void => {
    if (action === 'reactivate') {
      reactivate.mutate(
        { projectId, subItemId: subItem.id, action, expectedUpdatedAt: subItem.updatedAt },
        {
          onSuccess: (saved) => {
            showToast(t('notice.subItemReactivated', { name: saved.name }));
            if (opened.isClear()) setSelectedId(saved.id);
          },
          onError: (error) => showToast(errorText(error), 'destructive'),
        },
      );
      return;
    }
    opened.open({ kind: action, subItem });
  };

  return {
    dialog: opened.dialog,
    selectedId,
    isPending: reactivate.isPending,
    openAdd: () => opened.open({ kind: 'add' }),
    close: opened.close,
    finish,
    run,
  };
};
