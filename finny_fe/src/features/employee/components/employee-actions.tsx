import { useTranslation } from 'react-i18next';

import { Button, cn } from '@mindra-ui';

import styles from './employee.module.css';

import type { IEmployeeDetail } from '@finny/shared';

/** The dialogs a button of the record opens. */
export type TEmployeeDialog =
  | 'edit'
  | 'recordResignation'
  | 'changeResignation'
  | 'cancelResignation'
  | 'rehire'
  | 'markMistaken'
  | 'changeRehire'
  | 'cancelRehire';

/**
 * The dialog on screen, with `updatedAt` of the record it was opened on: the page may read the record
 * again behind it, and a step taken on the older reading is for the backend to refuse.
 */
export interface IOpenedEmployeeDialog {
  kind: TEmployeeDialog;
  updatedAt: string;
}

interface IEmployeeActionsProps {
  employee: IEmployeeDetail;
  onOpen: (dialog: TEmployeeDialog) => void;
  onDelete: () => void;
  isDeleting: boolean;
}

/**
 * The buttons of a record by its state (N1b, N4a, L1b, L3a) and by the caller (2a), as the backend
 * computes them; Figma 736:295904 and 739:102650 draw them. "Đề nghị nhập, đổi, bỏ" wait for the
 * bank document (TASK-1148).
 */
export const EmployeeActions = ({
  employee,
  onOpen,
  onDelete,
  isDeleting,
}: IEmployeeActionsProps) => {
  const { t } = useTranslation('employee');
  const { actions } = employee;
  const buttons: [boolean, TEmployeeDialog, string][] = [
    [actions.canRehire, 'markMistaken', 'action.markMistaken'],
    [actions.canRehire, 'rehire', 'action.rehire'],
    [actions.canChangeRehire, 'cancelRehire', 'action.cancelRehire'],
    [actions.canChangeRehire, 'changeRehire', 'action.changeRehire'],
    [actions.canRecordResignation, 'recordResignation', 'action.recordResignation'],
    [actions.canChangeResignation, 'cancelResignation', 'action.cancelResignation'],
    [actions.canChangeResignation, 'changeResignation', 'action.changeResignation'],
    [actions.canEdit, 'edit', 'action.edit'],
  ];
  const canWrite = actions.canDelete || buttons.some(([isShown]) => isShown);
  // 2a: where the buttons would be, someone without HR reads why they are not.
  if (!canWrite) {
    return (
      <p className={cn(styles.note, styles.actions, 'mindra-text-sm-regular')}>{t('viewOnly')}</p>
    );
  }
  return (
    <div className={styles.actions}>
      {actions.canDelete ? (
        <Button disabled={isDeleting} onClick={onDelete} type="button" variant="destructive">
          {t('action.delete')}
        </Button>
      ) : null}
      {buttons.map(([isShown, dialog, label]) =>
        isShown ? (
          <Button key={dialog} onClick={() => onOpen(dialog)} type="button" variant="outline">
            {t(label)}
          </Button>
        ) : null,
      )}
    </div>
  );
};
