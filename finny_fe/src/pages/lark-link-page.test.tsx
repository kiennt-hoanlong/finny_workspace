import { CONFIRM_PASSWORD_HEADER, EApiErrorCode, ELarkLinkSource } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { leaveForLark } from '@/features/lark-link';
import { I18nProvider } from '@/i18n';
import {
  findToast,
  larkCandidateFixture,
  larkLinkFixture,
  larkLinkStatusFixture,
  mindraFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
  unlinkedStatusFixture,
} from '@/test-utils';

import { routes } from '../router';

import type { ILarkLinkStatus } from '@finny/shared';

vi.mock('@/features/lark-link/leave', () => ({ leaveForLark: vi.fn() }));

const OWN_LINK = '*/api/backend/me/lark-link';
const AUTHORIZE_URL = 'https://accounts.larksuite.com/open-apis/authen/v1/authorize?state=s-1';
const ACCOUNT = 'Kế toán trưởng (ktt.lark@hoanlong.vn, ou_3b7e92a1), Tự liên kết';
const refuse = (code: EApiErrorCode, status = 409) =>
  HttpResponse.json({ code, message: code }, { status });

/** The whole app at `route`, on a desktop, for `user` whose link the server tells as `status`. */
const renderApp = (
  route: string,
  status: ILarkLinkStatus = unlinkedStatusFixture,
  user: Partial<typeof sessionUserFixture> = {},
) => {
  stubViewportWidth(1440);
  window.history.replaceState(null, '', route);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany: mindraFixture, ...user }),
    ),
    http.get('*/api/backend/auth/companies', () => HttpResponse.json([mindraFixture])),
    http.get(OWN_LINK, () => HttpResponse.json(status)),
  );
  const router = createMemoryRouter(routes, { initialEntries: [route] });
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
  return router;
};

const typePassword = async (dialog: HTMLElement, password: string): Promise<void> => {
  await userEvent.type(within(dialog).getByLabelText('Mật khẩu hiện tại'), password);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận' }));
};

describe('lark link page (FIN-04 UC-03)', () => {
  beforeAll(stubModalDialogs);
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.mocked(leaveForLark).mockClear();
    window.history.replaceState(null, '', '/');
  });

  it('shows "Chưa liên kết" with "Đăng nhập Lark" alone to someone without a link', async () => {
    renderApp('/lark-link');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Liên kết tài khoản Lark' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Liên kết tài khoản Lark của bạn để nhận tin của Finny trên Lark. Mỗi người chỉ liên kết một tài khoản Lark',
      ),
    ).toBeInTheDocument();
    expect(await screen.findByText('Chưa liên kết')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng nhập Lark' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Gỡ liên kết' })).not.toBeInTheDocument();
  });

  it('names the linked account and offers to change or remove a link that signs in', async () => {
    renderApp('/lark-link', larkLinkStatusFixture);

    expect(await screen.findByText(ACCOUNT)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đổi tài khoản Lark' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Gỡ liên kết' })).toBeEnabled();
    expect(screen.queryByText(/^Hãy bấm "Đăng nhập Lark"/)).not.toBeInTheDocument();
  });

  it('asks to confirm an account Finny matched by email, which has no email of its own', async () => {
    renderApp('/lark-link', {
      ...larkLinkStatusFixture,
      link: {
        ...larkLinkFixture,
        email: null,
        source: ELarkLinkSource.EmailMatch,
        canSignIn: false,
      },
    });

    expect(await screen.findByText('Kế toán trưởng (ou_3b7e92a1), Khớp email')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Hãy bấm "Đăng nhập Lark" để xác nhận đây là tài khoản Lark của bạn. Finny vẫn gửi tin tới tài khoản này khi bạn chưa xác nhận',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng nhập Lark' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Gỡ liên kết' })).toBeInTheDocument();
  });

  it('dims the button and says why while Lark is not connected (E1)', async () => {
    renderApp('/lark-link', {
      ...larkLinkStatusFixture,
      isLarkConnected: false,
      link: { ...larkLinkFixture, canSignIn: false },
    });

    expect(await screen.findByText('Chưa có kết nối Lark')).toBeInTheDocument();
    expect(screen.getByText('Hãy báo đội phát triển Finny')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng nhập Lark' })).toBeDisabled();
    expect(screen.queryByText(/^Hãy bấm "Đăng nhập Lark"/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gỡ liên kết' })).toBeEnabled();
  });

  it('asks for the password again and leaves for Lark only once it is right (E8)', async () => {
    const sent: (string | null)[] = [];
    server.use(
      http.post(`${OWN_LINK}/start`, ({ request }) => {
        sent.push(request.headers.get(CONFIRM_PASSWORD_HEADER));
        return sent.length === 1
          ? refuse(EApiErrorCode.PasswordConfirmationWrong, 403)
          : HttpResponse.json({ authorizeUrl: AUTHORIZE_URL });
      }),
    );
    renderApp('/lark-link');

    await userEvent.click(await screen.findByRole('button', { name: 'Đăng nhập Lark' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Nhập mật khẩu để liên kết tài khoản Lark',
    });
    expect(
      within(dialog).getByText(
        'Liên kết tài khoản Lark cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn',
      ),
    ).toBeInTheDocument();
    await typePassword(dialog, 'sai');

    expect(
      await within(dialog).findByText('Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn'),
    ).toBeInTheDocument();
    expect(leaveForLark).not.toHaveBeenCalled();

    await userEvent.clear(within(dialog).getByLabelText('Mật khẩu hiện tại'));
    await typePassword(dialog, 'dung');
    await waitFor(() => expect(leaveForLark).toHaveBeenCalledWith(AUTHORIZE_URL));
    expect(sent).toHaveLength(2);
    expect(sent.every((header) => header !== null && header !== '')).toBe(true);
  });

  it('words the password box after "Đổi tài khoản Lark" for a link that signs in', async () => {
    renderApp('/lark-link', larkLinkStatusFixture);

    await userEvent.click(await screen.findByRole('button', { name: 'Đổi tài khoản Lark' }));

    const dialog = await screen.findByRole('dialog', {
      name: 'Nhập mật khẩu để đổi tài khoản Lark',
    });
    expect(
      within(dialog).getByText(
        'Đổi tài khoản Lark cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn',
      ),
    ).toBeInTheDocument();
  });

  it('asks to confirm the account Lark named, saves it and stays on the screen (steps 4 to 6)', async () => {
    const calls: unknown[] = [];
    server.use(
      http.post(`${OWN_LINK}/return`, async ({ request }) => {
        calls.push(await request.json());
        return HttpResponse.json(larkCandidateFixture);
      }),
      http.post(`${OWN_LINK}/confirm`, async ({ request }) => {
        calls.push(await request.json());
        return HttpResponse.json(larkLinkStatusFixture);
      }),
    );
    const router = renderApp('/lark-link/return?code=c-1&state=s-1');

    const dialog = await screen.findByRole('dialog', {
      name: 'Liên kết tài khoản Finny của bạn với tài khoản Lark của Kế toán trưởng (ktt.lark@hoanlong.vn)?',
    });
    expect(within(dialog).getByText('Mã người dùng Lark: ou_3b7e92a1')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Liên kết' }));

    await findToast('Đã liên kết tài khoản Lark');
    expect(calls).toEqual([{ code: 'c-1', state: 's-1' }, { token: 'candidate-token' }]);
    await waitFor(() => expect(router.state.location.pathname).toBe('/lark-link'));
    expect(router.state.location.search).toBe('');
    expect(await screen.findByText(ACCOUNT)).toBeInTheDocument();
  });

  it('asks "Đổi liên kết" when the account replaces another one, without brackets for no email', async () => {
    server.use(
      http.post(`${OWN_LINK}/return`, () =>
        HttpResponse.json({
          ...larkCandidateFixture,
          displayName: 'Trưởng bộ phận QC',
          email: null,
          replacesDisplayName: 'Kế toán trưởng',
        }),
      ),
    );
    renderApp('/lark-link/return?code=c-1&state=s-1', larkLinkStatusFixture);

    const dialog = await screen.findByRole('dialog', {
      name: 'Đổi liên kết từ tài khoản Lark của Kế toán trưởng sang tài khoản Lark của Trưởng bộ phận QC?',
    });
    expect(
      within(dialog).getByText('Tin báo sẽ gửi tới tài khoản cũ và Tổng giám đốc'),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Đổi liên kết' })).toBeInTheDocument();
  });

  it('saves nothing when the question is answered "Không" (A1)', async () => {
    let confirmed = 0;
    server.use(
      http.post(`${OWN_LINK}/return`, () => HttpResponse.json(larkCandidateFixture)),
      http.post(`${OWN_LINK}/confirm`, () => {
        confirmed += 1;
        return HttpResponse.json(larkLinkStatusFixture);
      }),
    );
    const router = renderApp('/lark-link/return?code=c-1&state=s-1');

    const dialog = await screen.findByRole('dialog', { name: /^Liên kết tài khoản Finny/ });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/lark-link'));
    expect(confirmed).toBe(0);
  });

  it('comes back without a word when the person cancelled on the page of Lark (A1)', async () => {
    let asked = 0;
    server.use(
      http.post(`${OWN_LINK}/return`, () => {
        asked += 1;
        return HttpResponse.json(larkCandidateFixture);
      }),
    );
    const router = renderApp('/lark-link/return?error=access_denied&state=s-1');

    await waitFor(() => expect(router.state.location.pathname).toBe('/lark-link'));
    // The address changes before the page does: a text found in between belongs to the page leaving.
    await waitFor(() => expect(screen.getByText('Chưa liên kết')).toBeInTheDocument());
    expect(asked).toBe(0);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it.each([
    [EApiErrorCode.LarkSignInFailed, 'Đăng nhập Lark không thành công', 'Hãy thử lại'],
    [
      EApiErrorCode.LarkAccountTaken,
      'Tài khoản Lark này đã liên kết với một người dùng Finny khác',
      'Hãy đăng nhập đúng tài khoản Lark của mình, hoặc nhờ đồng nghiệp đã dùng tài khoản này gỡ liên kết',
    ],
    [
      EApiErrorCode.LarkAccountAlreadyLinked,
      'Tài khoản Lark này đã liên kết với bạn',
      'Hãy đăng nhập tài khoản Lark khác nếu muốn đổi',
    ],
    [
      EApiErrorCode.LarkAccountOutsideOrganisation,
      'Tài khoản Lark này không thuộc tổ chức Lark của Finny',
      'Hãy đăng nhập bằng tài khoản Lark làm việc của bạn',
    ],
    [EApiErrorCode.LarkLinkStateInvalid, 'Phiên liên kết không hợp lệ', 'Hãy bắt đầu lại'],
  ])('tells a round refused with %s on two lines, with "Đóng"', async (code, title, action) => {
    server.use(http.post(`${OWN_LINK}/return`, () => refuse(code)));
    const router = renderApp('/lark-link/return?code=c-1&state=s-1');

    const box = await screen.findByRole('alertdialog', { name: title });
    expect(within(box).getByText(action)).toBeInTheDocument();
    await userEvent.click(within(box).getByRole('button', { name: 'Đóng' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/lark-link'));
  });

  it('removes the link after the question and the password, signing Lark out on phones when ticked (A5)', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(`${OWN_LINK}/remove`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({ hasLoggedOutPhones: true });
      }),
    );
    renderApp('/lark-link', larkLinkStatusFixture);

    await userEvent.click(await screen.findByRole('button', { name: 'Gỡ liên kết' }));
    const question = await screen.findByRole('dialog', {
      name: 'Gỡ liên kết tài khoản Lark của Kế toán trưởng (ktt.lark@hoanlong.vn)?',
    });
    expect(
      within(question).getByText(
        'Bạn sẽ không tự đăng nhập qua Lark nữa. Tin báo sẽ gửi tới tài khoản này và Tổng giám đốc',
      ),
    ).toBeInTheDocument();
    const tick = within(question).getByRole('checkbox', { name: 'Đăng xuất Lark trên điện thoại' });
    expect(tick).not.toBeChecked();
    expect(
      within(question).getByText(
        'Mọi điện thoại đang đăng nhập tài khoản này sẽ bị đăng xuất, kể cả điện thoại mới',
      ),
    ).toBeInTheDocument();
    await userEvent.click(tick);
    await userEvent.click(within(question).getByRole('button', { name: 'Gỡ liên kết' }));

    const password = await screen.findByRole('dialog', {
      name: 'Nhập mật khẩu để gỡ liên kết tài khoản Lark',
    });
    expect(bodies).toEqual([]);
    await typePassword(password, 'dung');

    await findToast('Đã gỡ liên kết tài khoản Lark');
    expect(bodies).toEqual([{ shouldLogoutPhones: true }]);
  });

  it('tells in a box a link removed whose phones Lark could not sign out (E12)', async () => {
    server.use(
      http.post(`${OWN_LINK}/remove`, () => HttpResponse.json({ hasLoggedOutPhones: false })),
    );
    renderApp('/lark-link', larkLinkStatusFixture);

    await userEvent.click(await screen.findByRole('button', { name: 'Gỡ liên kết' }));
    const question = await screen.findByRole('dialog', { name: /^Gỡ liên kết tài khoản Lark của/ });
    await userEvent.click(within(question).getByRole('button', { name: 'Gỡ liên kết' }));
    await typePassword(
      await screen.findByRole('dialog', { name: 'Nhập mật khẩu để gỡ liên kết tài khoản Lark' }),
      'dung',
    );

    const box = await screen.findByRole('alertdialog', {
      name: 'Đã gỡ liên kết, nhưng chưa đăng xuất được Lark trên điện thoại',
    });
    expect(within(box).getByText('Hãy tự đăng xuất trong Lark')).toBeInTheDocument();
    expect(screen.queryByText('Đã gỡ liên kết tài khoản Lark')).not.toBeInTheDocument();
  });

  it.each([
    [EApiErrorCode.LarkLinkChanged, 'Việc này vừa được người khác làm', 'Hãy tải lại trang'],
    [EApiErrorCode.Internal, 'Gỡ liên kết không thành công, dữ liệu chưa thay đổi', 'Hãy thử lại'],
  ])('tells a removal refused with %s (E10, E11)', async (code, title, action) => {
    server.use(
      http.post(`${OWN_LINK}/remove`, () =>
        refuse(code, code === EApiErrorCode.Internal ? 500 : 409),
      ),
    );
    renderApp('/lark-link', larkLinkStatusFixture);

    await userEvent.click(await screen.findByRole('button', { name: 'Gỡ liên kết' }));
    const question = await screen.findByRole('dialog', { name: /^Gỡ liên kết tài khoản Lark của/ });
    await userEvent.click(within(question).getByRole('button', { name: 'Gỡ liên kết' }));
    await typePassword(
      await screen.findByRole('dialog', { name: 'Nhập mật khẩu để gỡ liên kết tài khoản Lark' }),
      'dung',
    );

    const box = await screen.findByRole('alertdialog', { name: title });
    expect(within(box).getByText(action)).toBeInTheDocument();
  });

  it('is open to someone who holds no role at any company, from the account menu', async () => {
    const router = renderApp('/profile', unlinkedStatusFixture, { activeCompany: null });

    await userEvent.click(await screen.findByRole('button', { name: /^Tài khoản/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Liên kết tài khoản Lark' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/lark-link'));
    expect(await screen.findByText('Chưa liên kết')).toBeInTheDocument();
  });

  it('is closed to someone who resigned everywhere: only their profile is left', async () => {
    const router = renderApp('/lark-link', unlinkedStatusFixture, {
      activeCompany: null,
      hasResigned: true,
    });

    await waitFor(() => expect(router.state.location.pathname).toBe('/profile'));
    await userEvent.click(await screen.findByRole('button', { name: /^Tài khoản/ }));
    expect(
      screen.queryByRole('menuitem', { name: 'Liên kết tài khoản Lark' }),
    ).not.toBeInTheDocument();
  });
});

describe('home page lines about the Lark link (FIN-04 UC-03)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('reminds someone without a link, and nobody who has one', async () => {
    renderApp('/');

    expect(
      await screen.findByText(
        'Bạn chưa liên kết tài khoản Lark nên chưa nhận được tin của Finny trên Lark.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Nếu bạn có tài khoản Lark thuộc tổ chức Lark của Finny, hãy vào menu tài khoản › Liên kết tài khoản Lark',
      ),
    ).toBeInTheDocument();
  });

  it('names the account linked since the last login, the time before the day', async () => {
    renderApp('/', {
      ...larkLinkStatusFixture,
      linkedSinceLastLogin: { displayName: 'Kế toán trưởng', at: '2027-01-15T00:50:00.000Z' },
    });

    expect(
      await screen.findByText(
        'Tài khoản của bạn vừa được liên kết với tài khoản Lark Kế toán trưởng lúc 07:50 15/01/2027.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Không phải bạn làm? Hãy bấm "Gỡ liên kết" ở Liên kết tài khoản Lark và báo quản trị viên',
      ),
    ).toBeInTheDocument();
  });
});
