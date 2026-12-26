import { EPayrollRequestStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnDate } from '@/lib';
import {
  Badge,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  Select,
  SelectOption,
} from '@mindra-ui';

import { PayrollDocumentButton } from './payroll-document-button';
import styles from './payroll-request.module.css';

import type { IPayrollRequestRow } from '@finny/shared';

import type { TBadgeVariant } from '@mindra-ui';

const STATUS_VARIANTS = {
  [EPayrollRequestStatus.Pending]: 'warning',
  [EPayrollRequestStatus.Approved]: 'success',
  [EPayrollRequestStatus.Rejected]: 'destructive',
  [EPayrollRequestStatus.Withdrawn]: 'secondary',
} as const satisfies Record<EPayrollRequestStatus, TBadgeVariant>;

const COLUMNS = [
  'submittedAt',
  'submittedBy',
  'kind',
  'newAccountNo',
  'status',
  'decidedBy',
  'decidedAt',
  'rejectReason',
  'document',
] as const;

const isStatus = (value: string): value is EPayrollRequestStatus =>
  Object.values<string>(EPayrollRequestStatus).includes(value);

interface IPayrollRequestStatusFilterProps {
  value: EPayrollRequestStatus | '';
  onChange: (status: EPayrollRequestStatus | '') => void;
}

/** "Trạng thái" of the requests of a record (Bảng 3.8): every state by default. */
export const PayrollRequestStatusFilter = ({
  value,
  onChange,
}: IPayrollRequestStatusFilterProps) => {
  const { t } = useTranslation('payrollRequest');
  const label = t('requests.statusFilter');
  return (
    <Select
      aria-label={label}
      onChange={(event) => onChange(isStatus(event.target.value) ? event.target.value : '')}
      value={value}
    >
      <SelectOption value="">
        {t('requests.filterValue', { label, value: t('requests.all') })}
      </SelectOption>
      {Object.values(EPayrollRequestStatus).map((status) => (
        <SelectOption key={status} value={status}>
          {t('requests.filterValue', { label, value: t(`status.${status}`) })}
        </SelectOption>
      ))}
    </Select>
  );
};

/** The bank document of a request: its name, and "Mở" for the three people of QT-44.2 g. */
const DocumentCell = ({ row }: { row: IPayrollRequestRow }) => {
  const name = row.documentName ?? '';
  return (
    <span className={styles.documentCell}>
      {name}
      {row.canOpenDocument ? <PayrollDocumentButton fileName={name} requestId={row.id} /> : null}
    </span>
  );
};

const day = (iso: string | null): string => (iso ? formatVnDate(new Date(iso)) : '');

/**
 * "Đề nghị đổi tài khoản nhận lương" of one record (sending step 5, Bảng 3.8): every request in
 * any state as the backend ordered them, newest first, the new number masked. The same table on
 * "Hồ sơ của tôi" and on the record page of "Nhân viên".
 */
export const PayrollRequestsTable = ({ rows }: { rows: IPayrollRequestRow[] }) => {
  const { t } = useTranslation('payrollRequest');
  return (
    <div className={styles.tableScroll}>
      <DataGrid>
        <GridHead>
          <GridRow>
            {COLUMNS.map((column) => (
              <GridHeaderCell key={column}>{t(`requests.${column}`)}</GridHeaderCell>
            ))}
          </GridRow>
        </GridHead>
        <GridBody>
          {rows.map((row) => (
            <GridRow key={row.id}>
              <GridCell>{day(row.submittedAt)}</GridCell>
              <GridCell>{row.submittedBy}</GridCell>
              <GridCell>{t(`kind.${row.kind}`)}</GridCell>
              <GridCell>{row.newAccountNo}</GridCell>
              <GridCell type="status">
                <Badge variant={STATUS_VARIANTS[row.status]}>{t(`status.${row.status}`)}</Badge>
              </GridCell>
              <GridCell>{row.decidedBy}</GridCell>
              <GridCell>{day(row.decidedAt)}</GridCell>
              <GridCell>{row.rejectReason}</GridCell>
              <GridCell>
                <DocumentCell row={row} />
              </GridCell>
            </GridRow>
          ))}
        </GridBody>
      </DataGrid>
    </div>
  );
};
