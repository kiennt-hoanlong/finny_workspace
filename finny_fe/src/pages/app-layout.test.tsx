import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { I18nProvider } from '@/i18n';
import {
  hoanLongFixture,
  mindraFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';
import { ToastProvider } from '@mindra-ui';

import { AppLayout } from './app-layout';

const VIEW_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);
const VIEW_USERS = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
const user = { ...sessionUserFixture, permissions: [VIEW_PARTNERS] };

const signInAs = (signedIn: typeof sessionUserFixture): void => {
  server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(signedIn)));
};

const renderFrame = (width: number) => {
  stubViewportWidth(width);
  const router = createMemoryRouter(
    [{ element: <AppLayout />, children: [{ path: '*', element: <p>page body</p> }] }],
    { initialEntries: ['/catalogs/partners'] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider locale="vi">
        {/* As `AppProviders` does: the frame tells the outcome of an export in a toast. */}
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
};

describe('AppLayout', () => {
  beforeAll(stubModalDialogs);

  beforeEach(() => {
    signInAs(user);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the page beside the expanded side menu on Desktop', async () => {
    renderFrame(1440);

    expect(screen.getByRole('main')).toHaveTextContent('page body');
    const menu = screen.getByRole('navigation', { name: 'Menu chính' });
    expect(await within(menu).findByRole('link', { current: 'page' })).toHaveTextContent(
      'Danh mục',
    );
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

  it('leaves out of the side menu the modules the user may not open (FIN-01 QT-26)', async () => {
    signInAs({ ...sessionUserFixture, permissions: [VIEW_USERS] });
    renderFrame(1440);

    const menu = screen.getByRole('navigation', { name: 'Menu chính' });
    expect(await within(menu).findByRole('link', { name: 'Hệ thống' })).toBeInTheDocument();
    expect(within(menu).queryByRole('link', { name: 'Danh mục' })).not.toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: 'Tổng quan' })).toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: 'Tiền mặt' })).toBeInTheDocument();
  });

  it('filters the drawer of Mobile the same way', async () => {
    signInAs({ ...sessionUserFixture, permissions: [] });
    renderFrame(375);
    await screen.findByRole('button', { name: `Tài khoản ${sessionUserFixture.name}` });

    await userEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    const drawer = screen.getByRole('dialog', { name: 'Menu chính' });
    expect(within(drawer).getByRole('link', { name: 'Tổng quan' })).toBeInTheDocument();
    expect(within(drawer).queryByRole('link', { name: 'Danh mục' })).not.toBeInTheDocument();
    expect(within(drawer).queryByRole('link', { name: 'Hệ thống' })).not.toBeInTheDocument();
  });

  it('carries the working company, as a switcher, and the account menu in the header', async () => {
    server.use(
      http.get('*/api/backend/auth/companies', () =>
        HttpResponse.json([hoanLongFixture, mindraFixture]),
      ),
    );
    renderFrame(1440);

    const header = within(screen.getByRole('banner'));
    expect(await header.findByRole('button', { name: /HL · Hoàn Long/ })).toBeInTheDocument();
    expect(
      header.getByRole('button', { name: `Tài khoản ${sessionUserFixture.name}` }),
    ).toBeInTheDocument();
    expect(header.getByRole('group', { name: 'Ngôn ngữ' })).toBeInTheDocument();
  });

  it('says above the page that the working company is inactive', async () => {
    signInAs({ ...user, activeCompany: { ...mindraFixture, isActive: false } });
    renderFrame(1440);

    const main = within(screen.getByRole('main'));
    expect(
      await main.findByText(
        'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
      ),
    ).toBeInTheDocument();
    expect(main.getByText('page body')).toBeInTheDocument();
  });

  it('keeps a user on a temporary password on the change-password page', async () => {
    signInAs({ ...user, mustChangePassword: true });
    const router = renderFrame(1440);

    await waitFor(() => expect(router.state.location.pathname).toBe('/change-password'));
  });
});
