import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
  EUserAccountStatus,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  larkLinkFixture,
  mindraFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
  userDetailFixture,
} from '@/test-utils';

import { routes } from '../router';

import type { IUserDetail } from '@finny/shared';

const VIEW = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
const ACCOUNT = `/system/users/${userDetailFixture.id}`;
const REMOVE = '*/api/backend/users/:id/lark-link/remove';
const linked: IUserDetail = {
  ...userDetailFixture,
  larkLink: larkLinkFixture,
  actions: { ...userDetailFixture.actions, canRemoveLarkLink: true },
};
const unlinked: IUserDetail = { ...userDetailFixture, larkLink: null };

/** The account page of `account`, on a desktop, for an administrator of Mindra. */
const openAccount = async (account: IUserDetail) => {
  stubViewportWidth(1440);
  let current = account;
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: mindraFixture,
        permissions: [VIEW],
      }),
    ),
    http.get('*/api/backend/auth/companies', () => HttpResponse.json([mindraFixture])),
    http.get('*/api/backend/users/:id', () => HttpResponse.json(current)),
  );
  const router = createMemoryRouter(routes, { initialEntries: [ACCOUNT] });
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
        })
      }
    >
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1, name: account.name });
  return {
    setAccount: (next: IUserDetail): void => {
      current = next;
    },
  };
};

const askToRemove = async (): Promise<HTMLElement> => {
  await userEvent.click(screen.getByRole('button', { name: 'Gỡ liên kết Lark' }));
  return screen.findByRole('dialog', {
    name: `Gỡ liên kết tài khoản Lark của ${userDetailFixture.name}?`,
  });
};

describe('the Lark link on the account page (FIN-01 UC 4.5, Luồng gỡ liên kết Lark)', () => {
  beforeAll(stubModalDialogs);
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the linked account, read-only, with no button for who may not remove it', async () => {
    await openAccount({ ...linked, actions: { ...linked.actions, canRemoveLarkLink: false } });

    expect(screen.getByText('Tài khoản Lark đang liên kết')).toBeInTheDocument();
    expect(
      screen.getByText('Kế toán trưởng (ktt.lark@hoanlong.vn, ou_3b7e92a1), Tự liên kết'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gỡ liên kết Lark' })).not.toBeInTheDocument();
  });

  it('shows "Chưa liên kết" for an account without a link', async () => {
    await openAccount(unlinked);

    expect(screen.getByText('Chưa liên kết')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gỡ liên kết Lark' })).not.toBeInTheDocument();
  });

  it('removes the link without a password, and says so above the account', async () => {
    const bodies: unknown[] = [];
    const { setAccount } = await openAccount(linked);
    server.use(
      http.post(REMOVE, async ({ request }) => {
        bodies.push(await request.json());
        setAccount(unlinked);
        return HttpResponse.json({ hasLoggedOutPhones: null });
      }),
    );

    const dialog = await askToRemove();
    expect(
      within(dialog).getByText(
        'Người này sẽ không tự đăng nhập qua Lark nữa. Tin báo sẽ gửi tới tài khoản Lark đó và Tổng giám đốc',
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('checkbox', { name: 'Đăng xuất Lark trên điện thoại' }),
    ).not.toBeChecked();
    expect(within(dialog).queryByLabelText('Mật khẩu hiện tại')).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gỡ liên kết' }));

    expect(
      await screen.findByText(`Đã gỡ liên kết tài khoản Lark của ${userDetailFixture.name}`),
    ).toBeInTheDocument();
    expect(bodies).toEqual([{ shouldLogoutPhones: false }]);
    expect(await screen.findByText('Chưa liên kết')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Gỡ liên kết Lark' })).not.toBeInTheDocument(),
    );
  });

  it.each([
    ['locked', { status: EUserAccountStatus.Locked }],
    ['someone who resigned', { hasResigned: true }],
  ])('says only the CEO is told when the account is %s', async (_case, over) => {
    await openAccount({ ...linked, ...over });

    const dialog = await askToRemove();

    expect(
      within(dialog).getByText(
        'Người này sẽ không tự đăng nhập qua Lark nữa. Tin báo sẽ gửi tới Tổng giám đốc',
      ),
    ).toBeInTheDocument();
  });

  it('tells in a box a link removed whose phones Lark could not sign out', async () => {
    const bodies: unknown[] = [];
    await openAccount(linked);
    server.use(
      http.post(REMOVE, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({ hasLoggedOutPhones: false });
      }),
    );

    const dialog = await askToRemove();
    await userEvent.click(
      within(dialog).getByRole('checkbox', { name: 'Đăng xuất Lark trên điện thoại' }),
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gỡ liên kết' }));

    const box = await screen.findByRole('alertdialog', {
      name: 'Đã gỡ liên kết, nhưng chưa đăng xuất được Lark trên điện thoại',
    });
    expect(within(box).getByText('Hãy nhờ người đó tự đăng xuất trong Lark')).toBeInTheDocument();
    expect(bodies).toEqual([{ shouldLogoutPhones: true }]);
  });

  it.each([
    [EApiErrorCode.LarkLinkChanged, 409, 'Việc này vừa được người khác làm', 'Hãy tải lại trang'],
    [
      EApiErrorCode.Internal,
      500,
      'Gỡ liên kết tài khoản Lark không thành công, dữ liệu chưa thay đổi',
      'Hãy thử lại',
    ],
  ])('tells a removal refused with %s in a box', async (code, status, title, action) => {
    await openAccount(linked);
    server.use(http.post(REMOVE, () => HttpResponse.json({ code, message: code }, { status })));

    const dialog = await askToRemove();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gỡ liên kết' }));

    const box = await screen.findByRole('alertdialog', { name: title });
    expect(within(box).getByText(action)).toBeInTheDocument();
  });
});
