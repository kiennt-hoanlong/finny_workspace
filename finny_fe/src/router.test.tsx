import { EUserRole } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { I18nProvider } from '@/i18n';
import { server, stubViewportWidth } from '@/test-utils';

import { routes } from './router';

const user = { id: 'u-1', name: 'Demo', email: 'demo@example.com', role: EUserRole.User };

const signIn = (): void => {
  server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(user)));
};

const signOut = (): void => {
  server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json({}, { status: 401 })));
};

const renderApp = (path: string) => {
  stubViewportWidth(1440);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
};

describe('routes', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends a guest to the login page, which has no side menu', async () => {
    signOut();
    const router = renderApp('/catalogs/partners');

    expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('?next=%2Fcatalogs%2Fpartners');
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('takes a signed-in user from the login page to the overview', async () => {
    signIn();
    const router = renderApp('/login');

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByRole('link', { current: 'page' })).toHaveAccessibleName('Tổng quan');
  });

  it('shows an unknown page inside the frame, under its module', async () => {
    signIn();
    renderApp('/catalogs/no-such-page');

    expect(
      await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Danh mục');
  });

  it('opens the partner list inside the frame, under the catalogs', async () => {
    signIn();
    renderApp('/catalogs/partners');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Danh bạ đối tác' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Menu chính' })).toBeInTheDocument();
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Danh mục');
  });

  it('opens a partner inside the frame, with its links under the catalogs', async () => {
    signIn();
    renderApp('/catalogs/partners/pt-1');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'NCC0001 An Phat Paper Co., Ltd' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Danh mục');
    const breadcrumb = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(within(breadcrumb).getByRole('link', { name: 'Danh bạ đối tác' })).toHaveAttribute(
      'href',
      '/catalogs/partners',
    );
    expect(screen.getByRole('link', { name: 'Sửa' })).toHaveAttribute(
      'href',
      '/catalogs/partners/pt-1/edit',
    );
  });

  it('keeps the side menu and the header when a page fails', async () => {
    // React Router reports what the boundary caught.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    signIn();
    server.use(http.get('*/products', () => HttpResponse.json({}, { status: 500 })));
    renderApp('/products');

    expect(await screen.findByRole('alert')).toHaveTextContent('Đã có lỗi xảy ra');
    expect(screen.getByRole('navigation', { name: 'Menu chính' })).toBeInTheDocument();
    expect(screen.getByRole('banner')).toHaveTextContent('Finny');
  });
});
