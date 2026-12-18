import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode, isApiError } from '@/lib';

import { usePayrollImportQuery } from '../hooks';
import { PayrollColumnTotals } from './payroll-column-totals';
import { PayrollImportEntries } from './payroll-import-entries';
import { PayrollImportHeader } from './payroll-import-header';
import { PayrollImportNotFound } from './payroll-import-not-found';
import styles from './payroll-import-view.module.css';
import { PayrollSkippedEmployees } from './payroll-skipped-employees';

import type { IPayrollImportDetail } from '@finny/shared';
import type { ReactNode } from 'react';

const FORBIDDEN = 403;

interface IPayrollImportViewProps {
  /** The `:importId` of the route. */
  importId: string;
  loading: ReactNode;
  /** Shown in the page's place when the backend refuses the import. */
  forbidden: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/**
 * What a file made (design 4.16 bước 4; Figma 1476:310071): the employees left out, then what the
 * design leaves to UC 4.16 bước 4 and 5, the totals of the file to hold against it and the
 * entries to open one by one.
 */
const PayrollImportScreen = ({ detail }: { detail: IPayrollImportDetail }) => (
  <div className={styles.screen}>
    <PayrollImportHeader detail={detail} />
    {detail.skipped.length > 0 ? <PayrollSkippedEmployees detail={detail} /> : null}
    <PayrollColumnTotals totals={detail.columnTotals} />
    <PayrollImportEntries importId={detail.id} />
  </div>
);

/**
 * The page of one payroll import. An import of another company, or one deleted since, is not
 * found: the backend answers both the same way. A read that fails while the import is on screen
 * leaves it there.
 */
export const PayrollImportView = ({
  importId,
  loading,
  forbidden,
  renderError,
}: IPayrollImportViewProps) => {
  const { data, error, isPending, refetch } = usePayrollImportQuery(importId);

  if (data) return <PayrollImportScreen detail={data} />;
  if (isPending) return loading;
  // BAD_REQUEST: the id of the address is not one an import can have.
  const isMissing = hasErrorCode(
    error,
    EApiErrorCode.PayrollImportNotFound,
    EApiErrorCode.NotFound,
    EApiErrorCode.BadRequest,
  );
  if (isMissing) return <PayrollImportNotFound />;
  if (isApiError(error) && error.status === FORBIDDEN) return forbidden;

  const handleRetry = (): void => {
    void refetch();
  };
  return renderError({
    onRetry: handleRetry,
    requestId: isApiError(error) ? error.requestId : undefined,
  });
};
