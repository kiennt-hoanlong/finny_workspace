import type {
  EEmployeeWarning,
  IRecordResignationInput,
  IRehireInput,
  IUpdateEmployeeInput,
} from '@finny/shared';
import type { ReactNode } from 'react';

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

/** A warning the backend asks to accept, and what its sentence names. */
export interface IWarningAsked {
  code: EEmployeeWarning;
  mentions: string[];
  /** Read by the warnings whose code lists several things at once. */
  details: readonly unknown[];
}

/** "Hủy nghỉ việc" and "Hủy làm việc lại". */
export interface ICancelStepVariables {
  id: string;
  /** `updatedAt` of the record as its dialog opened on it. */
  updatedAt: string;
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
  /** Starts "Thêm nhân viên"; given when the viewer may add one. */
  onCreate?: () => void;
}
