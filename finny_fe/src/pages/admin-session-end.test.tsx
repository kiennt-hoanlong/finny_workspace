import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import { server, sessionUserFixture, stubViewportWidth, userDetailFixture } from '@/test-utils';

import { routes } from '../router';

const SESSION_ENDED = 'Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại';
const VIEW = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
const USER_PATH = `/system/users/${userDetailFixture.id}`;
const unauthenticated = () => HttpResponse.json({}, { status: 401 });

/** The whole app on `entries`, the last one shown, for a viewer of FIN-01. */
const renderApp = (entries: string[]) => {
  stubViewportWidth(1440);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions: [VIEW] }),
    ),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: entries });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
};

/** The server ended the session: every request is answered 401, the refresh too. */
const endSession = (): void => {
  server.use(
    http.all('*/api/backend/*', unauthenticated),
    http.post('*/api/auth/refresh', unauthenticated),
  );
};

/** The login page says why (6a), and Back shows nothing of the page left. */
const expectLoggedOut = async (router: ReturnType<typeof renderApp>, gone: () => unknown) => {
  expect(await screen.findByText(SESSION_ENDED)).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/login');
  expect(gone()).toBeNull();

  await router.navigate(-1);
  await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  expect(gone()).toBeNull();
};

describe('a session that ended on the screens of a history (FIN-01 4.1 bước 6a)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('US-06 R31: opening the history of a user leads to the login page, and Back shows no row', async () => {
    const router = renderApp(['/system/users', USER_PATH]);
    const tab = await screen.findByRole('tab', { name: 'Lịch sử thay đổi' });
    await userEvent.click(tab);
    await screen.findByRole('row', { name: /Thêm người dùng/ });
    await userEvent.click(screen.getByRole('tab', { name: 'Thông tin chung' }));

    endSession();
    await userEvent.click(screen.getByRole('tab', { name: 'Lịch sử thay đổi' }));

    await expectLoggedOut(router, () => screen.queryByRole('row', { name: /Thêm người dùng/ }));
  });

  const openRoles = async () => {
    const router = renderApp(['/system/users', '/system/roles']);
    await screen.findByRole('button', { name: 'Lịch sử thay đổi' });
    return router;
  };

  it('US-08 R46: saving a role leads to the login page without the question of unsaved words', async () => {
    const router = await openRoles();
    await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Tên vai trò' }), ' mới');

    endSession();
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu' }));

    await expectLoggedOut(router, () => screen.queryByRole('dialog'));
  });

  it('US-08 R46: opening the history of a role leads to the login page, cells not saved included', async () => {
    const router = await openRoles();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Tạo, Danh bạ đối tác' }));
    expect(screen.getByText('1 ô chưa lưu')).toBeInTheDocument();

    endSession();
    await userEvent.click(screen.getByRole('button', { name: 'Lịch sử thay đổi' }));

    await expectLoggedOut(router, () => screen.queryByRole('dialog'));
  });
});
