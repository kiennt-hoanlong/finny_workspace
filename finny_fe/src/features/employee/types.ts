import type {
  EEmployeeWarning,
  IRecordResignationInput,
  IRehireInput,
  ISubmitPayrollRequestInput,
  IUpdateEmployeeInput,
} from '@finny/shared';
import type { ReactNode } from 'react';

/** The range of days of the history (Figma 739:103059): `YYYY-MM-DD`, `null` leaves a side open. */
export interface IHistoryRange {
  from: string | null;
  to: string | null;
}

export interface IUpdateEmployeeVariables {
  id: string;
  input: IUpdateEmployeeInput;
}

export interface IResignationVariables {
  id: string;
  input: IRecordResignationInput;
  /** "Ghi nhận nghỉ việc" or "Sửa ngày nghỉ việc". */
  isChange: boolean;
}

export interface IRehireVariables {
  id: string;
  input: IRehireInput;
  /** "Sửa ngày làm việc lại". */
  isChange: boolean;
}

export interface ISubmitPayrollRequestVariables {
  employeeId: string;
  input: ISubmitPayrollRequestInput;
  password: string;
}

export interface IDeleteEmployeeVariables {
  id: string;
  acknowledged: EEmployeeWarning[];
}

export interface IEmployeeListErrorProps {
  onRetry: () => void;
  /** Lets the user quote the failed request in a report. */
  requestId?: string;
}

/** A feature may not import the app's common components, so the page hands them in. */
export interface IEmployeeListProps {
  loading: ReactNode;
  renderError: (props: IEmployeeListErrorProps) => ReactNode;
}
