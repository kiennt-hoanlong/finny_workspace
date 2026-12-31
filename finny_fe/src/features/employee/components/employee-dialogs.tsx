import { useTranslation } from 'react-i18next';

import { formatIsoAsVnDate } from '@mindra-ui';

import { useCancelRehireMutation, useCancelResignationMutation } from '../hooks';
import { ConfirmDialog } from './confirm-dialog';
import { EmployeeFormDialog } from './employee-form-dialog';
import { RehireDialog } from './rehire-dialog';
import { ResignationDialog } from './resignation-dialog';
import { useRefusalText } from './use-refusal-text';

import type { IEmployeeDetail, IRehireRecorded } from '@finny/shared';

import type { IOpenedEmployeeDialog } from './employee-actions';

interface IEmployeeDialogsProps {
  employee: IEmployeeDetail;
  dialog: IOpenedEmployeeDialog | null;
  onClose: () => void;
  /** A sentence of Bảng 3.6 for the page to show once a step is saved. */
  onDone: (notice: string) => void;
}

/** Bảng 3.6: a locked account is told of, and "đã báo" only when an administrator was. */
const getBackToWorkKey = ({ user, isAdministratorTold }: IRehireRecorded): string => {
  if (!user?.isLocked) return 'done.backToWork';
  return isAdministratorTold ? 'done.backToWorkTold' : 'done.backToWorkLocked';
};

/** The dialog the button of the record opened, one at a time. */
export const EmployeeDialogs = ({ employee, dialog, onClose, onDone }: IEmployeeDialogsProps) => {
  const { t } = useTranslation('employee');
  const refusal = useRefusalText();
  const cancelResignation = useCancelResignationMutation();
  const cancelRehire = useCancelRehireMutation();
  const { code } = employee;
  const day = (value: string | null): string => (value ? formatIsoAsVnDate(value) : '');

  if (dialog === null) return null;
  const { kind, updatedAt } = dialog;
  switch (kind) {
    case 'edit':
      return (
        <EmployeeFormDialog
          companyName={employee.companyName}
          employee={employee}
          onClose={onClose}
          onSaved={(saved) => onDone(t('done.saved', { code: saved.code }))}
        />
      );
    case 'recordResignation':
    case 'changeResignation':
      return (
        <ResignationDialog
          employee={employee}
          isChange={kind === 'changeResignation'}
          onClose={onClose}
          onSaved={(date) => onDone(t('done.resignationSaved', { date: day(date), code }))}
          updatedAt={updatedAt}
        />
      );
    case 'rehire':
    case 'markMistaken':
    case 'changeRehire':
      return (
        <RehireDialog
          employee={employee}
          isChange={kind === 'changeRehire'}
          isMistaken={kind === 'markMistaken'}
          onClose={onClose}
          updatedAt={updatedAt}
          onSaved={(date, saved) =>
            onDone(
              date === null
                ? t(getBackToWorkKey(saved), { code })
                : t('done.rehireSaved', { date: day(date), code }),
            )
          }
        />
      );
    case 'cancelResignation':
      return (
        <ConfirmDialog
          isOpen
          confirmLabel={t('action.cancelResignation')}
          error={refusal(cancelResignation.error)}
          isPending={cancelResignation.isPending}
          message={t('resignation.cancelConfirm', { date: day(employee.resignationDate), code })}
          onClose={onClose}
          title={t('resignation.cancelTitle')}
          onConfirm={() =>
            cancelResignation.mutate(
              { id: employee.id, updatedAt },
              {
                onSuccess: () => onDone(t('done.resignationCancelled', { code })),
              },
            )
          }
        />
      );
    case 'cancelRehire':
      return (
        <ConfirmDialog
          isOpen
          confirmLabel={t('action.cancelRehire')}
          error={refusal(cancelRehire.error)}
          isPending={cancelRehire.isPending}
          message={t('rehire.cancelConfirm', { date: day(employee.rehireDate), code })}
          onClose={onClose}
          title={t('rehire.cancelTitle')}
          onConfirm={() =>
            cancelRehire.mutate(
              { id: employee.id, updatedAt },
              {
                onSuccess: () => onDone(t('done.rehireCancelled', { code })),
              },
            )
          }
        />
      );
    default:
      return null;
  }
};
