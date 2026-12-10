import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import {
  BREAKPOINT_QUERIES,
  Button,
  IconButton,
  Menu,
  MenuItem,
  MoreHorizontalIcon,
  useMediaQuery,
} from '@mindra-ui';

import { useDeactivateDepartmentMutation } from '../hooks';
import { CreateDepartmentDialog } from './create-department-dialog';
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
  /** The selected row was deleted: nothing is selected any more. */
  onDeleted: () => void;
}

interface IDepartmentAction {
  id: string;
  label: string;
  variant: TButtonVariant;
  /** A tablet keeps it as a button; the others fold into "…" (Figma 736:295490). */
  isKept: boolean;
  disabled?: boolean;
  run: () => void;
}

type TOpenDialog = 'history' | 'edit' | 'delete' | 'create' | null;

/**
 * The buttons over the tree (FIN-01 UC 4.7; Figma 736:295173). A button shows exactly when the
 * backend says the viewer may use it now: the tree's `canCreate`, the selected row's `actions`;
 * "Lịch sử thay đổi" for any selected row. "Dùng lại" has no design and is not shown.
 */
export const DepartmentActions = ({ selected, canCreate, onDeleted }: IDepartmentActionsProps) => {
  const { t } = useTranslation('department');
  const isDesktop = useMediaQuery(BREAKPOINT_QUERIES.desktop);
  const [openDialog, setOpenDialog] = useState<TOpenDialog>(null);
  const deactivate = useDeactivateDepartmentMutation();
  const can = selected?.actions;
  const close = (): void => setOpenDialog(null);
  const open = (dialog: TOpenDialog) => () => setOpenDialog(dialog);

  // A refusal (5a) has no sentence yet: the tree stays as it is (plan B1).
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
        disabled: deactivate.isPending,
        run: () => deactivate.mutate(selected.id),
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
      run: open('create'),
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
          disabled={action.disabled}
          onClick={action.run}
          variant={action.variant}
        >
          {action.label}
        </Button>
      ))}
      {selected ? (
        <>
          <DepartmentHistoryDialog
            department={selected}
            isOpen={openDialog === 'history'}
            onClose={close}
          />
          <EditDepartmentDialog
            department={selected}
            isOpen={openDialog === 'edit'}
            onClose={close}
          />
          <DeleteDepartmentDialog
            department={selected}
            isOpen={openDialog === 'delete'}
            onClose={close}
            onDeleted={() => {
              close();
              onDeleted();
            }}
          />
        </>
      ) : null}
      <CreateDepartmentDialog isOpen={openDialog === 'create'} onClose={close} />
    </div>
  );
};
