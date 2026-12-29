import { APP_PATHS } from '@/constants';
import { COMPANIES_PATH } from '@/features/company';
import { DEPARTMENTS_PATH } from '@/features/department';
import { EMPLOYEES_PATH } from '@/features/employee';
import { NOTICES_PATH } from '@/features/notice';
import { USERS_PATH } from '@/features/user';
import {
  AccessReviewPage,
  CeoApprovalsPage,
  CompaniesPage,
  CompanyDetailPage,
  DepartmentsPage,
  EmployeeDetailPage,
  EmployeesPage,
  PayrollApprovalsPage,
  RolesPage,
  SentNoticesPage,
  SessionsPage,
  SystemPage,
  UserDetailPage,
  UsersPage,
} from '@/pages';

import type { RouteObject } from 'react-router';

/** The pages under "Hệ thống" (Quản trị), each under the path of that module of the side menu. */
export const systemRoutes: RouteObject[] = [
  // The overview of "Hệ thống": the way to its screens (FIN-01 UC 4.12).
  { path: APP_PATHS.system, element: <SystemPage /> },
  {
    path: USERS_PATH,
    children: [
      { index: true, element: <UsersPage /> },
      { path: ':id', element: <UserDetailPage /> },
    ],
  },
  { path: COMPANIES_PATH, element: <CompaniesPage /> },
  { path: `${COMPANIES_PATH}/:id`, element: <CompanyDetailPage /> },
  { path: DEPARTMENTS_PATH, element: <DepartmentsPage /> },
  // FIN-01 UC 4.8.
  {
    path: EMPLOYEES_PATH,
    children: [
      { index: true, element: <EmployeesPage /> },
      { path: ':id', element: <EmployeeDetailPage /> },
    ],
  },
  { path: APP_PATHS.payrollApprovals, element: <PayrollApprovalsPage /> },
  // FIN-01 UC 4.11 and 4.12.
  { path: APP_PATHS.roles, element: <RolesPage /> },
  { path: APP_PATHS.accessReview, element: <AccessReviewPage /> },
  { path: APP_PATHS.sessions, element: <SessionsPage /> },
  // FIN-04 UC-02: "Quản trị › Kết nối › Thông báo đã gửi".
  { path: NOTICES_PATH, element: <SentNoticesPage /> },
  // FIN-21 UC 4.9: open to a CEO and to whoever sent a request.
  { path: APP_PATHS.ceoApprovals, element: <CeoApprovalsPage /> },
];
