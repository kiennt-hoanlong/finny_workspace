import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { hasErrorCode, isApiError } from '@/lib';
import { Callout } from '@mindra-ui';

import { usePayrollImportQuery } from '../hooks';
import { dropMarkIssues } from '../post-outcome';
import { useDismissPayrollMark } from '../use-dismiss-payroll-mark';
import { PayrollColumnTotals } from './payroll-column-totals';
import { PayrollImportEntries } from './payroll-import-entries';
import { PayrollImportHeader } from './payroll-import-header';
import { PayrollImportMarks } from './payroll-import-marks';
import { PayrollImportNotFound } from './payroll-import-not-found';
import { PayrollImportNotice } from './payroll-import-notice';
import styles from './payroll-import-view.module.css';
import { PayrollPostIssues } from './payroll-post-issues';
import { PayrollSkippedEmployees } from './payroll-skipped-employees';

import type { IPayrollImportDetail } from '@finny/shared';
import type { ReactNode } from 'react';

import type { IPayrollPostOutcome } from '../types';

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
 * What a file made (design 4.16 bước 3, Figma 1665:235390): what is to be put right first, the
 * entries to open one by one, the employees left out, then the totals of the file to hold against
 * it, which the design leaves out. A file nobody could be taken in from has only the third.
 */
const PayrollImportScreen = ({ detail }: { detail: IPayrollImportDetail }) => {
  const { t } = useTranslation('payrollImport');
  const [outcome, setOutcome] = useState<IPayrollPostOutcome | null>(null);
  // Once no draft is left there is nothing more to put right.
  const held = detail.draftCount > 0 ? outcome : null;
  const dismissal = useDismissPayrollMark(detail, (entryId) =>
    setOutcome((last) => (last === null ? null : dropMarkIssues(last, entryId))),
  );

  return (
    <div className={styles.screen}>
      <PayrollImportHeader detail={detail} onHeld={setOutcome} titleRef={dismissal.titleRef} />
      <PayrollImportNotice detail={detail} outcome={held} />
      {detail.hasEntryImport ? <Callout title={t('detail.hasEntryImport')} tone="warning" /> : null}
      {held ? <PayrollPostIssues issues={held.issues} /> : null}
      {detail.marks.length > 0 ? (
        <PayrollImportMarks dismissal={dismissal} marks={detail.marks} />
      ) : null}
      {detail.entryCount > 0 ? <PayrollImportEntries detail={detail} /> : null}
      {detail.skipped.length > 0 ? <PayrollSkippedEmployees detail={detail} /> : null}
      {detail.employeeCount > 0 ? <PayrollColumnTotals totals={detail.columnTotals} /> : null}
    </div>
  );
};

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

  if (data) return <PayrollImportScreen key={data.id} detail={data} />;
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
