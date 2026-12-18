import { useState } from 'react';

import { useNavigate } from 'react-router';

import { payrollImportPath, useAccountingOverviewQuery } from '@/features/journal';
import { isApiError } from '@/lib';

import { usePayrollImportList } from '../use-payroll-import-list';
import { ImportPayrollDialog } from './import-payroll-dialog';
import { PayrollImportList } from './payroll-import-list';
import { PayrollImportsHeader } from './payroll-imports-header';
import styles from './payroll-imports-view.module.css';

import type { IAccountingCatchUpRange, IPayrollImport } from '@finny/shared';
import type { ReactNode } from 'react';

import type { IPaginatedResponse } from '@/lib';

const FORBIDDEN = 403;

interface IPayrollImportsViewProps {
  loading: ReactNode;
  /** Shown in the page's place when the backend refuses the imports. */
  forbidden: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

interface IPayrollImportsScreenProps {
  catchUp: IAccountingCatchUpRange | null;
  page: IPaginatedResponse<IPayrollImport>;
  isStale: boolean;
  onPageChange: (page: number) => void;
}

/** The header, the imports and, once asked for, the dialog that takes a file in. */
const PayrollImportsScreen = ({
  catchUp,
  page,
  isStale,
  onPageChange,
}: IPayrollImportsScreenProps) => {
  const navigate = useNavigate();
  const [isImporting, setIsImporting] = useState(false);
  // Design 4.16 bước 4: what the file made is shown on the page of the import.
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
        onPageChange={onPageChange}
      />
      {isImporting && catchUp ? (
        <ImportPayrollDialog
          catchUp={catchUp}
          onClose={() => setIsImporting(false)}
          onImported={openImport}
        />
      ) : null}
    </div>
  );
};

/**
 * "Lương nhập bù" (FIN-13 UC 4.16 bước 1; Figma 1475:301664): the payroll files taken in for the
 * months the company catches up on, and the way to take another in. The months come with the
 * figures of the "Kế toán" page, so the page waits for both.
 */
export const PayrollImportsView = ({
  loading,
  forbidden,
  renderError,
}: IPayrollImportsViewProps) => {
  const { query, setPage } = usePayrollImportList();
  const overview = useAccountingOverviewQuery();

  if (query.isPending || overview.isPending) return loading;
  if (query.isError || overview.isError) {
    const error = query.error ?? overview.error;
    if (isApiError(error) && error.status === FORBIDDEN) return forbidden;
    const handleRetry = (): void => {
      if (query.isError) void query.refetch();
      if (overview.isError) void overview.refetch();
    };
    return renderError({
      onRetry: handleRetry,
      requestId: isApiError(error) ? error.requestId : undefined,
    });
  }

  return (
    <PayrollImportsScreen
      catchUp={overview.data.catchUp}
      isStale={query.isPlaceholderData}
      onPageChange={setPage}
      page={query.data}
    />
  );
};
