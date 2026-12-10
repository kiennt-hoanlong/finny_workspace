import { EUserRole } from '@finny/shared';

import { ForbiddenState, ListSkeleton } from '@/components/common';
import { GuestOnly, LOGIN_PATH, RequireAuth } from '@/features/auth';
import {
  EditPartnerPage,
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

/** No locale in URLs: the language comes from a cookie / the browser (i18n). */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <HomePage /> },
          { element: <GuestOnly />, children: [{ path: LOGIN_PATH, element: <LoginPage /> }] },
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
            // The partner API answers signed-in users only.
            element: <RequireAuth fallback={<ListSkeleton rows={3} />} />,
            children: [
              { path: 'partners', element: <PartnersPage /> },
              { path: 'partners/new', element: <NewPartnerPage /> },
              { path: 'partners/:id', element: <PartnerDetailPage /> },
              { path: 'partners/:id/edit', element: <EditPartnerPage /> },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
