import { ELoginNotice, WORKING_COMPANY_HEADER } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import { hoanLongFixture, mindraFixture, server, sessionUserFixture } from '@/test-utils';

import { routes } from './router';

import type { ILoginNotice } from '@finny/shared';

const SESSION_ENDED = 'Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại';
const unauthenticated = () => HttpResponse.json({}, { status: 401 });

const renderApp = (route: string) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return { router, queryClient };
};

const beGuest = (): void => {
  server.use(
    http.get('*/api/backend/auth/me', unauthenticated),
    http.post('*/api/auth/refresh', unauthenticated),
  );
};

const beSignedIn = (user = sessionUserFixture): void => {
  server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(user)));
};

const acceptLoginOf = (user: typeof sessionUserFixture, notice: ILoginNotice | null): void => {
  server.use(
    http.post('*/api/auth/login', () => {
      beSignedIn(user);
      return HttpResponse.json({ user, notice });
    }),
  );
};

const logIn = async (): Promise<void> => {
  await userEvent.type(await screen.findByLabelText('Email'), 'demo@example.com');
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
};

describe('login and what follows it', () => {
  it('shows the login notice once, on the page the login opens', async () => {
    beGuest();
    acceptLoginOf(sessionUserFixture, {
      code: ELoginNotice.NoRoleAtDefaultCompany,
      defaultCompanyName: 'Mindra',
    });
    const { router } = renderApp('/login');
    await logIn();

    const notice = 'Bạn không còn vai trò ở Mindra nên đang làm việc ở Hoàn Long';
    expect(await screen.findByText(notice)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/products');

    await userEvent.click(screen.getByRole('link', { name: 'Trang chủ' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

  it('opens the page without a notice when the login has none', async () => {
    beGuest();
    acceptLoginOf(sessionUserFixture, null);
    const { router } = renderApp('/login');
    await logIn();

    await waitFor(() => expect(router.state.location.pathname).toBe('/products'));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('takes a user with a temporary password to the change-password page, whatever ?next says', async () => {
    beGuest();
    acceptLoginOf({ ...sessionUserFixture, mustChangePassword: true }, null);
    const { router } = renderApp('/login?next=%2Fproducts');
    await logIn();

    expect(await screen.findByRole('heading', { name: 'Đổi mật khẩu' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/change-password');
    expect(
      within(screen.getByRole('main')).getByRole('button', { name: 'Đăng xuất' }),
    ).toBeInTheDocument();
  });

  it('returns to the login page, without a session message, on logout', async () => {
    beSignedIn();
    server.use(
      http.post('*/api/auth/logout', () => {
        beGuest();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = renderApp('/');
    await userEvent.click(await screen.findByRole('button', { name: 'Đăng xuất' }));

    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: '/login', search: '' });
    expect(screen.queryByText(SESSION_ENDED)).not.toBeInTheDocument();
  });
});

describe('a session that ended (6a)', () => {
  it('sends a signed-in user whose request is answered 401 to the login page with the message', async () => {
    beSignedIn();
    const { router } = renderApp('/products?q=pen');
    expect(await screen.findByText('Xin chào, Demo User')).toBeInTheDocument();

    beGuest();
    server.use(http.get('*/api/backend/products', unauthenticated));
    await userEvent.type(screen.getByRole('searchbox'), 'x');

    expect(await screen.findByText(SESSION_ENDED)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    const query = new URLSearchParams(router.state.location.search);
    expect(query.get('reason')).toBe('session-ended');
    expect(query.get('next')).toMatch(/^\/products\?q=pen/);
    expect(screen.getByLabelText('Mật khẩu')).toBeInTheDocument();
  });

  it('sends a user whose session ended on a protected page to the login page with the message', async () => {
    beSignedIn();
    const { router, queryClient } = renderApp('/change-password');
    expect(await screen.findByRole('heading', { name: 'Đổi mật khẩu' })).toBeInTheDocument();

    beGuest();
    await queryClient.invalidateQueries();

    expect(await screen.findByText(SESSION_ENDED)).toBeInTheDocument();
    expect(router.state.location).toMatchObject({
      pathname: '/login',
      search: '?reason=session-ended&next=%2Fchange-password',
    });
  });

  it('shows the login page without the message to a visitor who was never signed in', async () => {
    beGuest();
    const { router } = renderApp('/products/new');

    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?next=%2Fproducts%2Fnew');
    expect(screen.queryByText(SESSION_ENDED)).not.toBeInTheDocument();
  });

  it('leaves a visitor on a public page alone when a request is answered 401', async () => {
    beGuest();
    server.use(http.get('*/api/backend/products', unauthenticated));
    const { router } = renderApp('/');
    expect(await screen.findByRole('link', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });
});

describe('the working company in the app shell', () => {
  it('shows the company in the top bar and the 6b message to a user whose roles open no screen', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    renderApp('/');
    expect(await screen.findByText('HL · Hoàn Long')).toBeInTheDocument();
    expect(
      screen.getByText(/^Vai trò của bạn tại Hoàn Long chưa có màn hình nào ở bản hiện tại\./),
    ).toBeInTheDocument();
    const menu = within(screen.getByRole('navigation'));
    expect(menu.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Trang chủ',
      'Sản phẩm',
    ]);
  });

  it('sends the company of this tab with a write, and the new one after a switch (H04)', async () => {
    const companies: (string | null)[] = [];
    beSignedIn({ ...sessionUserFixture, role: 'ADMIN' });
    server.use(
      http.get('*/api/backend/auth/companies', () =>
        HttpResponse.json([hoanLongFixture, mindraFixture]),
      ),
      http.post('*/api/backend/auth/active-company', () =>
        HttpResponse.json({ ...sessionUserFixture, role: 'ADMIN', activeCompany: mindraFixture }),
      ),
      http.post('*/api/backend/products', ({ request }) => {
        companies.push(request.headers.get(WORKING_COMPANY_HEADER));
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    const { router } = renderApp('/products/new');
    const save = async (): Promise<void> => {
      await userEvent.type(await screen.findByLabelText('Tên sản phẩm'), 'Coffee');
      await userEvent.clear(screen.getByLabelText('Giá'));
      await userEvent.type(screen.getByLabelText('Giá'), '12');
      await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled());
    };
    await save();

    await userEvent.click(screen.getByRole('button', { name: /HL · Hoàn Long/ }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Chuyển pháp nhân' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByRole('button', { name: /MDR · Mindra/ })).toBeInTheDocument();

    await router.navigate('/products/new');
    await save();
    expect(companies).toEqual([hoanLongFixture.id, mindraFixture.id]);
  });
});
