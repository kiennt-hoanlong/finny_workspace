import { APP_PATHS } from '@/constants';

export const EMPLOYEES_PATH = APP_PATHS.employees;
export const PAYROLL_APPROVALS_PATH = APP_PATHS.payrollApprovals;

/** The page of one record. */
export const getEmployeePath = (id: string): string =>
  `${EMPLOYEES_PATH}/${encodeURIComponent(id)}`;

/** Search length of the list, as the backend takes it. */
export const EMPLOYEE_SEARCH_MAX_LENGTH = 200;

/** Where the bank document of a request opens, through the frontend server. */
export const getPayrollDocumentUrl = (requestId: string): string =>
  `/api/backend/payroll-requests/${encodeURIComponent(requestId)}/document`;
