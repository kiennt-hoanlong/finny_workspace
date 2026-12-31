import { APP_PATHS } from '@/constants';
import { COMPANIES_PATH } from '@/features/company';
import { DEPARTMENTS_PATH } from '@/features/department';
import { EMPLOYEES_PATH } from '@/features/employee';
import { NOTICES_PATH } from '@/features/notice';
import { USERS_PATH } from '@/features/user';
import {
  AccessReviewPage,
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

/** The screens of "Hệ thống" (FIN-01, FIN-04), inside the frame of the app and its `LeaveGuard` (`router.tsx`). */
export const systemPages: RouteObject[] = [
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
];
