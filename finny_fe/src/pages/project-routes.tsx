import { APP_PATHS } from '@/constants';

import { EXPENSE_ITEM_ROUTE } from './expense-item-routes';
import { ProjectDetailPage } from './project-detail-page';
import { ProjectsPage } from './projects-page';

import type { RouteObject } from 'react-router';

/** FIN-02 UC 4.15: the projects of the working company, and the page of one project. */
const PROJECT_ROUTE: RouteObject = {
  path: APP_PATHS.projects,
  children: [
    { index: true, element: <ProjectsPage /> },
    { path: ':id', element: <ProjectDetailPage /> },
  ],
};

/** The three levels of expenses (QT-38 b): the items, then the projects with their sub items. */
export const EXPENSE_CATALOG_ROUTES: RouteObject[] = [EXPENSE_ITEM_ROUTE, PROJECT_ROUTE];
