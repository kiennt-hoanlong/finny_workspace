import { EUserRole } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { I18nProvider } from '@/i18n';
import { server, stubModalDialogs, stubViewportWidth } from '@/test-utils';

import { AppLayout } from './app-layout';

const user = { id: 'u-1', name: 'Demo', email: 'demo@example.com', role: EUserRole.User };

const renderFrame = (width: number) => {
  stubViewportWidth(width);
  const router = createMemoryRouter(
    [{ element: <AppLayout />, children: [{ path: '*', element: <p>page body</p> }] }],
    { initialEntries: ['/catalogs/partners'] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
};

describe('AppLayout', () => {
  beforeAll(stubModalDialogs);

  beforeEach(() => {
    server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(user)));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the page beside the expanded side menu on Desktop', () => {
    renderFrame(1440);

    expect(screen.getByRole('main')).toHaveTextContent('page body');
    const menu = screen.getByRole('navigation', { name: 'Menu chính' });
    expect(within(menu).getByRole('link', { current: 'page' })).toHaveTextContent('Danh mục');
    expect(screen.queryByRole('button', { name: 'Mở menu' })).not.toBeInTheDocument();
  });

  it('collapses and expands the side menu from its panel button', async () => {
    renderFrame(1440);

    await userEvent.click(screen.getByRole('button', { name: 'Thu gọn menu' }));
    expect(screen.getByRole('link', { name: 'Tiền mặt' })).not.toHaveTextContent('Tiền mặt');

    await userEvent.click(screen.getByRole('button', { name: 'Mở rộng menu' }));
    expect(screen.getByRole('link', { name: 'Tiền mặt' })).toHaveTextContent('Tiền mặt');
  });

  it('starts with the side menu collapsed on Tablet', () => {
    renderFrame(1024);

    expect(screen.getByRole('button', { name: 'Mở rộng menu' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tiền mặt' })).not.toHaveTextContent('Tiền mặt');
  });

  it('opens the side menu as a drawer on Mobile, closed once a link is followed', async () => {
    const router = renderFrame(375);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    const drawer = screen.getByRole('dialog', { name: 'Menu chính' });
    await userEvent.click(within(drawer).getByRole('link', { name: 'Tiền mặt' }));

    expect(router.state.location.pathname).toBe('/cash');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
