import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from '@/features/approval';
import {
  BREAKPOINT_QUERIES,
  Button,
  IconButton,
  Menu,
  MenuItem,
  MoreHorizontalIcon,
  useMediaQuery,
} from '@mindra-ui';

import { useDepartmentStatusWrites } from '../use-department-status-writes';
import { DeleteDepartmentDialog } from './delete-department-dialog';
import { DepartmentHistoryDialog } from './department-history-dialog';
import styles from './department.module.css';
import { EditDepartmentDialog } from './edit-department-dialog';

import type { IDepartmentTreeRow } from '@finny/shared';

import type { TButtonVariant } from '@mindra-ui';

interface IDepartmentActionsProps {
  /** The row the actions apply to; none selected, only "Thêm phòng ban" may show. */
  selected: IDepartmentTreeRow | undefined;
  canCreate: boolean;
  /** Opens "Thêm phòng ban", which the empty tree opens too (Figma 824:15104). */
  onCreate: () => void;
  /** The selected row was deleted: nothing is selected any more. */
  onDeleted: () => void;
  /** The selected row was saved, maybe under another parent: the tree shows it. */
  onEdited: (id: string) => void;
}

interface IDepartmentAction {
  id: string;
  label: string;
  variant: TButtonVariant;
  /** A tablet keeps it as a button; the others fold into "…" (Figma 736:295490). */
  isKept: boolean;
  disabled?: boolean;
  isBusy?: boolean;
  run: () => void;
}

type TDialog = 'history' | 'edit' | 'delete';

interface IOpenedDialog {
  dialog: TDialog;
  department: IDepartmentTreeRow;
}

/**
 * The buttons over the tree (FIN-01 UC 4.7; Figma 736:295173, 824:13910). A button shows exactly
 * when the backend says the viewer may use it now: the tree's `canCreate`, the selected row's
 * `actions`; "Lịch sử thay đổi" for any selected row. "Dùng lại" takes the place of "Ngừng dùng"
 * on an inactive row. A stop is checked, then asked about; a reuse acts at once (step 5).
 */
export const DepartmentActions = ({
  selected,
  canCreate,
  onCreate,
  onDeleted,
  onEdited,
}: IDepartmentActionsProps) => {
  const { t } = useTranslation('department');
  const isDesktop = useMediaQuery(BREAKPOINT_QUERIES.desktop);
  // With the row it was opened on: a dialog outlives its row leaving the search or the filter.
  const [opened, setOpened] = useState<IOpenedDialog | null>(null);
  const status = useDepartmentStatusWrites();
  const can = selected?.actions;
  const close = (): void => setOpened(null);
  const open = (dialog: TDialog) => () => {
    if (selected) setOpened({ dialog, department: selected });
  };

  const offered: (IDepartmentAction | false | undefined)[] = [
    selected && {
      id: 'history',
      label: t('action.history'),
      variant: 'outline',
      isKept: false,
      run: open('history'),
    },
    can?.canEdit && {
      id: 'edit',
      label: t('action.edit'),
      variant: 'outline',
      isKept: false,
      run: open('edit'),
    },
    can?.canDeactivate &&
      selected && {
        id: 'deactivate',
        label: t('action.deactivate'),
        variant: 'outline',
        isKept: false,
        disabled: status.isPending,
        isBusy: status.isChecking,
        run: () => status.askDeactivate(selected),
      },
    can?.canReactivate &&
      selected && {
        id: 'reactivate',
        label: t('action.reactivate'),
        variant: 'outline',
        isKept: false,
        disabled: status.isPending,
        run: () => status.reactivate(selected),
      },
    can?.canDelete && {
      id: 'delete',
      label: t('action.delete'),
      variant: 'destructive',
      isKept: true,
      run: open('delete'),
    },
    canCreate && {
      id: 'create',
      label: t('action.create'),
      variant: 'default',
      isKept: true,
      run: onCreate,
    },
  ];
  const actions = offered.filter((action): action is IDepartmentAction => Boolean(action));
  const folded = isDesktop ? [] : actions.filter(({ isKept }) => !isKept);
  const buttons = actions.filter((action) => !folded.includes(action));

  return (
    <div className={styles.actions}>
      {folded.length > 0 ? (
        <Menu
          align="end"
          trigger={
            <IconButton aria-label={t('action.more')} variant="outline">
              <MoreHorizontalIcon />
            </IconButton>
          }
        >
          {folded.map((action) => (
            <MenuItem key={action.id} disabled={action.disabled} onSelect={action.run}>
              {action.label}
            </MenuItem>
          ))}
        </Menu>
      ) : null}
      {buttons.map((action) => (
        <Button
          key={action.id}
          aria-busy={action.isBusy}
          disabled={action.disabled}
          onClick={action.run}
          variant={action.variant}
        >
          {action.label}
        </Button>
      ))}
      {opened ? (
        <>
          <DepartmentHistoryDialog
            department={opened.department}
            isOpen={opened.dialog === 'history'}
            onClose={close}
          />
          <EditDepartmentDialog
            department={opened.department}
            isOpen={opened.dialog === 'edit'}
            onClose={close}
            onSaved={onEdited}
          />
          <DeleteDepartmentDialog
            department={opened.department}
            isOpen={opened.dialog === 'delete'}
            onClose={close}
            onDeleted={() => {
              close();
              onDeleted();
            }}
          />
        </>
      ) : null}
      <ConfirmQuestionDialog
        confirmLabel={t('action.deactivate')}
        consequence={t('deactivate.description')}
        isOpen={status.question.department !== null}
        isPending={status.question.isPending}
        onCancel={status.question.onClose}
        onConfirm={status.question.onConfirm}
        question={t('deactivate.title', { name: status.question.department?.name })}
      />
    </div>
  );
};
