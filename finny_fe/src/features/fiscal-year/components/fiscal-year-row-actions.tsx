import { useTranslation } from 'react-i18next';

import { Button, Tooltip } from '@mindra-ui';

import styles from './fiscal-year.module.css';

import type { IFiscalYearDetail } from '@finny/shared';
import type { MouseEvent } from 'react';

interface IFiscalYearRowActionsProps {
  year: IFiscalYearDetail;
  /** Each button shows with its cell of FIN-02 at an active company (QT-63, QT-16.2). */
  canUpdate: boolean;
  canDelete: boolean;
  /** An active company: "Rút đề nghị" needs no cell, only the requester (QT-63 a, QT-83 c2). */
  canWrite: boolean;
  onEdit: (year: IFiscalYearDetail) => void;
  onDelete: (year: IFiscalYearDetail) => void;
  /** 4.3 3c: the requester withdraws the change of the issue date waiting for the CEO. */
  onWithdraw: (year: IFiscalYearDetail) => void;
}

/**
 * The buttons at the end of a row of the years. While a change of the issue date waits for the CEO,
 * the whole year is held: "Sửa" and "Xóa" stay, dimmed and saying why (QT-93 f).
 */
export const FiscalYearRowActions = ({
  year,
  canUpdate,
  canDelete,
  canWrite,
  onEdit,
  onDelete,
  onWithdraw,
}: IFiscalYearRowActionsProps) => {
  const { t } = useTranslation('fiscalYear');
  const pending = year.pendingStatementsChange;

  // A press on a button of the row is not a press on the row.
  const act = (event: MouseEvent, action?: (row: IFiscalYearDetail) => void): void => {
    event.stopPropagation();
    action?.(year);
  };
  const renderButton = (label: string, action: (row: IFiscalYearDetail) => void) =>
    pending ? (
      <Tooltip content={t('pendingYear')}>
        <Button
          aria-disabled
          className={styles.dimmed}
          onClick={(event) => act(event)}
          size="sm"
          variant="outline"
        >
          {label}
        </Button>
      </Tooltip>
    ) : (
      <Button onClick={(event) => act(event, action)} size="sm" variant="outline">
        {label}
      </Button>
    );

  return (
    <span className={styles.rowActions}>
      {canUpdate ? renderButton(t('action.edit'), onEdit) : null}
      {canWrite && pending?.canWithdraw ? (
        <Button onClick={(event) => act(event, onWithdraw)} size="sm" variant="outline">
          {t('action.withdraw')}
        </Button>
      ) : null}
      {canDelete ? renderButton(t('action.delete'), onDelete) : null}
    </span>
  );
};
