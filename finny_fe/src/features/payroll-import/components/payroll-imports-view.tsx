import { useState } from 'react';

import { useNavigate } from 'react-router';

import { payrollImportPath, useAccountingOverviewQuery } from '@/features/journal';
import { isApiError, useKeptRead } from '@/lib';

import { usePayrollImportList } from '../use-payroll-import-list';
import { ImportPayrollDialog } from './import-payroll-dialog';
import { PayrollImportList } from './payroll-import-list';
import { PayrollImportUndoDialog } from './payroll-import-undo-dialog';
import { PayrollImportsHeader } from './payroll-imports-header';
import styles from './payroll-imports-view.module.css';

import type { IAccountingCatchUpRange, IPayrollImport } from '@finny/shared';
import type { ReactNode } from 'react';

import type { IPaginatedResponse } from '@/lib';

import type { TPayrollImportUndo } from '../use-payroll-import-action-problem';

const FORBIDDEN = 403;

interface IPayrollImportsViewProps {
  loading: ReactNode;
  /** Shown in the page's place when the backend refuses the imports. */
  forbidden: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/** An action chosen in the menu of a row, and the import it is on. */
interface IRowAction {
  action: TPayrollImportUndo;
  payrollImport: IPayrollImport;
}

interface IPayrollImportsScreenProps {
  catchUp: IAccountingCatchUpRange | null;
  page: IPaginatedResponse<IPayrollImport>;
  isStale: boolean;
  onPageChange: (page: number) => void;
}

/**
 * The header, the imports and, once asked for, the dialog that takes a file in or the one that
 * cancels or deletes an import. The list is read again behind it.
 */
const PayrollImportsScreen = ({
  catchUp,
  page,
  isStale,
  onPageChange,
}: IPayrollImportsScreenProps) => {
  const navigate = useNavigate();
  const [isImporting, setIsImporting] = useState(false);
  const [rowAction, setRowAction] = useState<IRowAction | null>(null);
  const closeRowAction = (): void => setRowAction(null);
  // The import as last read: a refused try reads the list again, with the import's new version.
  const actedOn = rowAction
    ? (page.items.find(({ id }) => id === rowAction.payrollImport.id) ?? rowAction.payrollImport)
    : null;
  // Design 4.16 bước 3: what the file made is shown on the page of the import.
  const openImport = ({ id }: IPayrollImport): void => {
    void navigate(payrollImportPath(id));
  };

  return (
    <div className={styles.screen}>
      <PayrollImportsHeader catchUp={catchUp} onImport={() => setIsImporting(true)} />
      <PayrollImportList
        imports={page.items}
        isStale={isStale}
        meta={page.meta}
        onAction={(action, payrollImport) => setRowAction({ action, payrollImport })}
        onPageChange={onPageChange}
      />
      {isImporting && catchUp ? (
        <ImportPayrollDialog
          catchUp={catchUp}
          onClose={() => setIsImporting(false)}
          onImported={openImport}
        />
      ) : null}
      {rowAction && actedOn ? (
        <PayrollImportUndoDialog
          action={rowAction.action}
          onClose={closeRowAction}
          onDone={closeRowAction}
          payrollImport={actedOn}
        />
      ) : null}
    </div>
  );
};

/**
 * "Lương nhập bù" (FIN-13 UC 4.16 bước 1; Figma 1665:235078): the payroll files taken in for the
 * months the company catches up on, and the way to take another in. The months come with the
 * figures of the "Kế toán" page, so the page waits for both. It stays, with an open dialog and what
 * was typed in it, while either cannot be read again.
 */
export const PayrollImportsView = ({
  loading,
  forbidden,
  renderError,
}: IPayrollImportsViewProps) => {
  const { query, setPage } = usePayrollImportList();
  const imports = useKeptRead(query);
  const overview = useKeptRead(useAccountingOverviewQuery());

  const failures = [imports, overview].flatMap(({ failure }) => failure ?? []);
  if (failures.some(({ error }) => isApiError(error, FORBIDDEN))) return forbidden;
  const [failure] = failures;
  if (failure) {
    const handleRetry = (): void => failures.forEach(({ onRetry }) => onRetry());
    return renderError({ onRetry: handleRetry, requestId: failure.requestId });
  }
  if (!imports.data || !overview.data) return loading;

  return (
    <PayrollImportsScreen
      catchUp={overview.data.catchUp}
      isStale={query.isPlaceholderData}
      onPageChange={setPage}
      page={imports.data}
    />
  );
};
