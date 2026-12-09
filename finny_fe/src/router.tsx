import { EUserRole } from '@finny/shared';

import { ForbiddenState, ListSkeleton } from '@/components/common';
import { CHANGE_PASSWORD_PATH, GuestOnly, LOGIN_PATH, RequireAuth } from '@/features/auth';
import {
  ChangePasswordPage,
  HomePage,
  LoginPage,
  NewPartnerPage,
  NewProductPage,
  NotFoundPage,
  PartnerDetailPage,
  PartnersPage,
  ProductDetailPage,
  ProductsPage,
  RootLayout,
  RouteError,
} from '@/pages';

import type { RouteObject } from 'react-router';

/**
 * Guests only reach the login page. Every other page needs a signed-in user and sits in
 * `AppLayout`, under the path of its module from `APP_PATHS` (e.g. `catalogs/partners`), so the
 * side menu marks that module. No locale in URLs: the language comes from a cookie / the browser.
 */
export const routes: RouteObject[] = [
  {
    element: <GuestOnly />,
    errorElement: <RouteError />,
    children: [{ path: LOGIN_PATH, element: <LoginPage /> }],
  },
  {
    element: <RootLayout />,
    // Last resort, for a failure of the frames themselves.
    errorElement: <RouteError />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'products', element: <ProductsPage /> },
          {
            element: <GuestLayout />,
            children: [{ path: LOGIN_PATH, element: <LoginPage />, errorElement: <RouteError /> }],
          },
          {
            element: <RequireAuth fallback={<ListSkeleton rows={3} />} />,
            children: [{ path: CHANGE_PASSWORD_PATH, element: <ChangePasswordPage /> }],
          },
          { path: 'products/:id', element: <ProductDetailPage /> },
          {
            element: <AppLayout />,
            children: [
              {
                // Inside the frame: a failing page keeps the side menu and the header.
                errorElement: <RouteError />,
                children: [
                  { index: true, element: <HomePage /> },
                  { path: 'products', element: <ProductsPage /> },
                  {
                    element: (
                      <RequireAuth
                        fallback={<ListSkeleton rows={3} />}
                        forbidden={<ForbiddenState />}
                        role={EUserRole.Admin}
                      />
                    ),
                    children: [{ path: 'products/new', element: <NewProductPage /> }],
                  },
                  { path: 'products/:id', element: <ProductDetailPage /> },
                  {
                    path: PARTNERS_PATH,
                    children: [
                      { index: true, element: <PartnersPage /> },
                      { path: 'new', element: <NewPartnerPage /> },
                      { path: ':id', element: <PartnerDetailPage /> },
                      { path: ':id/edit', element: <EditPartnerPage /> },
                    ],
                  },
                  { path: '*', element: <NotFoundPage /> },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];
