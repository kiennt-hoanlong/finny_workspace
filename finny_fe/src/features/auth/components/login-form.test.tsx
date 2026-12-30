import { EApiErrorCode, ELoginNotice } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { LoginForm } from './login-form';

import type { TLocale } from '@/i18n';

const LABELS = {
  en: { email: 'Email', password: 'Password', submit: 'Log in' },
  vi: { email: 'Email', password: 'Mật khẩu', submit: 'Đăng nhập' },
};

const fillAndSubmit = async (email: string, password: string, locale: TLocale = 'en') => {
  const labels = LABELS[locale];
  if (email) await userEvent.type(screen.getByLabelText(labels.email), email);
  if (password) await userEvent.type(screen.getByLabelText(labels.password), password);
  await userEvent.click(screen.getByRole('button', { name: labels.submit }));
};

const submitAgainst = async (response: () => Response, locale: TLocale = 'en') => {
  server.use(http.post('*/auth/login', response));
  renderWithProviders(<LoginForm />, { locale });
  await fillAndSubmit('demo@example.com', 'password123', locale);
};

const refuse =
  (code: EApiErrorCode, status: number, retryAfterSeconds?: number, failedAttempts?: number) =>
  () =>
    HttpResponse.json({ code, retryAfterSeconds, failedAttempts }, { status });

describe('LoginForm', () => {
  it.each([
    ['password', 'demo@example.com', '', 'Chưa nhập Mật khẩu. Hãy nhập đủ email và mật khẩu'],
    ['email', '', 'password123', 'Chưa nhập Email. Hãy nhập đủ email và mật khẩu'],
  ] as const)(
    'marks an empty %s field and sends nothing (2b)',
    async (field, email, password, message) => {
      const sent = vi.fn();
      server.use(
        http.post('*/auth/login', () => {
          sent();
          return HttpResponse.json({}, { status: 500 });
        }),
      );
      renderWithProviders(<LoginForm />, { locale: 'vi' });
      await fillAndSubmit(email, password, 'vi');

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.getByLabelText(LABELS.vi[field])).toHaveAttribute('aria-invalid', 'true');
      expect(sent).not.toHaveBeenCalled();
    },
  );

  it('says so when a pasted email is cut at the limit (NFR 8, H05, v2.39)', async () => {
    renderWithProviders(<LoginForm />, { locale: 'vi' });
    await userEvent.click(screen.getByLabelText(LABELS.vi.email));
    await userEvent.paste(`${'a'.repeat(250)}@m.vn`);

    expect(screen.getByLabelText(LABELS.vi.email)).toHaveValue(`${'a'.repeat(250)}@m.v`);
    expect(
      await screen.findByText('Email tối đa 254 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
  });

  it('says so when a pasted password is cut at the limit (NFR 8, v2.39)', async () => {
    renderWithProviders(<LoginForm />, { locale: 'vi' });
    await userEvent.click(screen.getByLabelText(LABELS.vi.password));
    await userEvent.paste('p'.repeat(129));

    expect(screen.getByLabelText(LABELS.vi.password)).toHaveValue('p'.repeat(128));
    expect(
      await screen.findByText('Mật khẩu tối đa 128 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
  });

  it('sends a malformed email and a short password on: only the server judges them', async () => {
    let receivedBody: unknown = null;
    server.use(
      http.post('*/auth/login', async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json({ code: EApiErrorCode.InvalidCredentials }, { status: 401 });
      }),
    );
    renderWithProviders(<LoginForm />, { locale: 'vi' });
    await fillAndSubmit('abc', 'x', 'vi');

    expect(
      await screen.findByText('Email hoặc mật khẩu không đúng. Hãy nhập lại'),
    ).toBeInTheDocument();
    expect(receivedBody).toEqual({ email: 'abc', password: 'x' });
  });

  it('shows and hides the password', async () => {
    renderWithProviders(<LoginForm />, { locale: 'vi' });
    const password = screen.getByLabelText('Mật khẩu');
    expect(password).toHaveAttribute('type', 'password');

    await userEvent.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));
    expect(password).toHaveAttribute('type', 'text');

    await userEvent.click(screen.getByRole('button', { name: 'Ẩn mật khẩu' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it.each([
    [
      'vi',
      'Quên mật khẩu? Hãy nhờ quản trị viên cấp lại mật khẩu tạm. Nếu bạn là quản trị viên duy nhất, hãy báo Tổng giám đốc Hoàn Long',
    ],
    [
      'en',
      'Forgot your password? Ask an administrator for a new temporary password. If you are the only administrator, tell the General Director of Hoàn Long',
    ],
  ] as const)(
    'always tells how to get a forgotten password back, and offers no link (2a, H23, H24): %s',
    (locale, text) => {
      renderWithProviders(<LoginForm />, { locale });
      expect(screen.getByText(text)).toBeInTheDocument();
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    },
  );

  describe('placeholders (TASK-1235)', () => {
    it.each([
      ['vi', 'Nhập email', 'Nhập mật khẩu'],
      ['en', 'Enter your email', 'Enter your password'],
    ] as const)('hints what to type in both boxes (H25, H26): %s', (locale, email, password) => {
      renderWithProviders(<LoginForm />, { locale });
      expect(screen.getByLabelText(LABELS[locale].email)).toHaveAttribute('placeholder', email);
      expect(screen.getByLabelText(LABELS[locale].password)).toHaveAttribute(
        'placeholder',
        password,
      );
    });

    it.each([
      ['email', 'Nhập email'],
      ['password', 'Nhập mật khẩu'],
    ] as const)(
      'gives way to what is typed in the %s box and comes back once it is cleared (E20)',
      async (field, placeholder) => {
        renderWithProviders(<LoginForm />, { locale: 'vi' });
        const input = screen.getByPlaceholderText(placeholder);
        expect(input).toBe(screen.getByLabelText(LABELS.vi[field]));

        await userEvent.type(input, 'a');
        expect(input.matches(':placeholder-shown')).toBe(false);

        await userEvent.clear(input);
        expect(input.matches(':placeholder-shown')).toBe(true);
      },
    );

    it('stays in the password box while the password is shown and hidden again (E21)', async () => {
      renderWithProviders(<LoginForm />, { locale: 'vi' });
      const password = screen.getByLabelText(LABELS.vi.password);

      await userEvent.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));
      expect(password).toHaveAttribute('type', 'text');
      expect(password).toHaveAttribute('placeholder', 'Nhập mật khẩu');

      await userEvent.click(screen.getByRole('button', { name: 'Ẩn mật khẩu' }));
      expect(password).toHaveAttribute('type', 'password');
      expect(password).toHaveAttribute('placeholder', 'Nhập mật khẩu');
    });

    it('stays in both boxes next to the messages of empty fields (2b, R23)', async () => {
      renderWithProviders(<LoginForm />, { locale: 'vi' });
      await fillAndSubmit('', '', 'vi');

      expect(
        await screen.findByText('Chưa nhập Email. Hãy nhập đủ email và mật khẩu'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Chưa nhập Mật khẩu. Hãy nhập đủ email và mật khẩu'),
      ).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Nhập email')).toHaveValue('');
      expect(screen.getByPlaceholderText('Nhập mật khẩu')).toHaveValue('');
    });
  });

  describe('the reason in the address (6a)', () => {
    it.each([
      ['session-ended', 'vi', 'Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại'],
      ['session-ended', 'en', 'Your session has ended. Please log in again'],
      [
        'role-changed',
        'vi',
        'Phiên đăng nhập đã kết thúc vì vai trò của bạn vừa thay đổi. Hãy đăng nhập lại',
      ],
      [
        'role-changed',
        'en',
        'Your session has ended because your roles have just changed. Please log in again',
      ],
    ] as const)('says why the visitor is here: %s, %s (E34)', (reason, locale, text) => {
      renderWithProviders(<LoginForm />, { locale, route: `/login?reason=${reason}` });

      expect(screen.getByRole('status').textContent).toBe(text);
    });

    it('says nothing for a reason it does not know (R12)', () => {
      renderWithProviders(<LoginForm />, { route: '/login?reason=abc' });

      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  it('posts the credentials and returns to ?next', async () => {
    let receivedBody: unknown = null;
    server.use(
      http.post('*/auth/login', async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json({ user: sessionUserFixture, notice: null });
      }),
    );
    const { router } = renderWithProviders(<LoginForm />, {
      route: '/login?next=/catalogs/partners/new',
    });
    await fillAndSubmit('  demo@example.com ', 'password123');
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/new'));
    expect(receivedBody).toEqual({ email: 'demo@example.com', password: 'password123' });
  });

  it('opens "Hồ sơ của tôi" for an account that has no working company (UC 4.1, 5b; E13)', async () => {
    server.use(
      http.post('*/auth/login', () =>
        HttpResponse.json({
          user: { ...sessionUserFixture, activeCompany: null },
          notice: { code: ELoginNotice.NoActiveRole, defaultCompanyName: null },
        }),
      ),
    );
    const { router } = renderWithProviders(<LoginForm />, { route: '/login' });
    await fillAndSubmit('demo@example.com', 'password123');
    await waitFor(() => expect(router.state.location.pathname).toBe('/profile'));
  });

  it.each([
    ['3a', EApiErrorCode.InvalidCredentials, 401, 'Email hoặc mật khẩu không đúng. Hãy nhập lại'],
    ['3d', EApiErrorCode.AccountLocked, 403, 'Tài khoản đã bị khóa. Hãy liên hệ quản trị viên'],
    [
      '3d for an administrator',
      EApiErrorCode.AccountLockedAdministrator,
      403,
      'Tài khoản đã bị khóa. Hãy liên hệ quản trị viên khác, hoặc báo Tổng giám đốc Hoàn Long nếu bạn là quản trị viên duy nhất',
    ],
    [
      '3d for someone who resigned',
      EApiErrorCode.AccountLockedResigned,
      403,
      'Tài khoản đã bị khóa vì bạn đã nghỉ việc. Nếu bạn vẫn đang làm, hãy báo bộ phận Nhân sự',
    ],
    [
      '3e',
      EApiErrorCode.TemporaryPasswordExpired,
      403,
      'Mật khẩu tạm đã hết hạn. Hãy nhờ quản trị viên cấp lại',
    ],
    [
      '3e for an administrator',
      EApiErrorCode.TemporaryPasswordExpiredAdministrator,
      403,
      'Mật khẩu tạm đã hết hạn. Hãy nhờ quản trị viên cấp lại, hoặc báo Tổng giám đốc Hoàn Long nếu bạn là quản trị viên duy nhất',
    ],
  ])('shows the message of branch %s for its error code', async (_branch, code, status, text) => {
    await submitAgainst(refuse(code, status), 'vi');
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(screen.getByRole('alert').textContent).toBe(text);
  });

  describe('temporary lock', () => {
    const NOW = new Date('2026-12-09T09:05:00+07:00');

    beforeEach(() => {
      vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('says when the lock that this attempt started ends (3b, R16)', async () => {
      await submitAgainst(refuse(EApiErrorCode.LoginLockStarted, 429, 900, 5), 'vi');
      expect(
        await screen.findByText(
          'Bạn đã nhập sai 5 lần. Tài khoản bị khóa tạm đến 09:20. Hãy thử lại sau',
        ),
      ).toBeInTheDocument();
    });

    it.each(['UTC', 'America/New_York'])(
      'says the end in Vietnam time on a computer set to %s (E110, TASK-1573)',
      async (zone) => {
        vi.stubEnv('TZ', zone);
        vi.setSystemTime(new Date('2026-12-30T11:15:00.000Z'));
        await submitAgainst(refuse(EApiErrorCode.LoginLockStarted, 429, 900, 5), 'vi');
        const alert = await screen.findByText(/Tài khoản bị khóa tạm đến/);
        vi.unstubAllEnvs();
        expect(alert).toHaveTextContent('Tài khoản bị khóa tạm đến 18:30.');
      },
    );

    it('says the same in English (3b, R18)', async () => {
      await submitAgainst(refuse(EApiErrorCode.LoginLockStarted, 429, 900, 5));
      expect(
        await screen.findByText(
          'You entered the wrong password 5 times. The account is temporarily locked until 09:20. Please try again later',
        ),
      ).toBeInTheDocument();
    });

    it('writes the number of wrong passwords the server counted, not a fixed 5 (3b, E18)', async () => {
      await submitAgainst(refuse(EApiErrorCode.LoginLockStarted, 429, 900, 3), 'vi');
      expect(
        await screen.findByText(
          'Bạn đã nhập sai 3 lần. Tài khoản bị khóa tạm đến 09:20. Hãy thử lại sau',
        ),
      ).toBeInTheDocument();
    });

    it('falls back to the message of 3c when the server does not say the number', async () => {
      await submitAgainst(refuse(EApiErrorCode.LoginLockStarted, 429, 900), 'vi');
      expect(
        await screen.findByText('Tài khoản đang bị khóa tạm đến 09:20. Hãy thử lại sau'),
      ).toBeInTheDocument();
    });

    it('says when a lock already in place ends (3c)', async () => {
      await submitAgainst(refuse(EApiErrorCode.LoginLocked, 429, 900), 'vi');
      expect(
        await screen.findByText('Tài khoản đang bị khóa tạm đến 09:20. Hãy thử lại sau'),
      ).toBeInTheDocument();
    });

    it('greys out the login button while the email typed is the one locked (3c, E16)', async () => {
      await submitAgainst(refuse(EApiErrorCode.LoginLocked, 429, 900), 'vi');
      const button = screen.getByRole('button', { name: LABELS.vi.submit });
      await waitFor(() => expect(button).toBeDisabled());

      const email = screen.getByLabelText(LABELS.vi.email);
      await userEvent.clear(email);
      await userEvent.type(email, 'other@example.com');
      expect(button).toBeEnabled();

      await userEvent.clear(email);
      await userEvent.type(email, ' DEMO@example.com ');
      expect(button).toBeDisabled();
    });

    it('turns the login button back on once the lock ends (3c, E17)', async () => {
      // A lock of one second, on the real clock: fake timers would also stop the request.
      await submitAgainst(refuse(EApiErrorCode.LoginLocked, 429, 1), 'vi');
      const button = screen.getByRole('button', { name: LABELS.vi.submit });
      await waitFor(() => expect(button).toBeDisabled());

      await waitFor(() => expect(button).toBeEnabled(), { timeout: 3000 });
    });

    it('writes the lock end in English too', async () => {
      await submitAgainst(refuse(EApiErrorCode.LoginLocked, 429, 900));
      expect(
        await screen.findByText(
          'The account is temporarily locked until 09:20. Please try again later',
        ),
      ).toBeInTheDocument();
    });
  });

  it('reads a 401 without a code (a proxy in between) as wrong credentials', async () => {
    await submitAgainst(() => HttpResponse.json({}, { status: 401 }));
    expect(
      await screen.findByText('Incorrect email or password. Please try again'),
    ).toBeInTheDocument();
  });

  it.each([
    ['the rate limit is hit', refuse(EApiErrorCode.RateLimited, 429)],
    ['a lock does not say when it ends', refuse(EApiErrorCode.LoginLocked, 429)],
  ])('does not blame the credentials when %s', async (_case, response) => {
    await submitAgainst(response);
    expect(
      await screen.findByText('Too many attempts. Please try again later.'),
    ).toBeInTheDocument();
  });

  it.each([
    ['the server fails', () => HttpResponse.json({}, { status: 502 })],
    ['the network fails', () => HttpResponse.error()],
    ['the server refuses the input', refuse(EApiErrorCode.ValidationFailed, 400)],
    ['the response has an unexpected shape', () => HttpResponse.json({ user: { id: 1 } })],
  ])('asks to try again when %s', async (_case, response) => {
    await submitAgainst(response);
    expect(
      await screen.findByText("Can't log in right now. Please try again."),
    ).toBeInTheDocument();
  });

  it('tells a user whose session ended why they are on the login page (6a)', () => {
    renderWithProviders(<LoginForm />, {
      locale: 'vi',
      route: '/login?reason=session-ended&next=%2Fcatalogs%2Fpartners',
    });
    expect(screen.getByRole('status')).toHaveTextContent(
      'Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại',
    );
  });

  it('tells a user who changed their password to log in with the new one', () => {
    renderWithProviders(<LoginForm />, { locale: 'vi', route: '/login?reason=password-changed' });
    expect(screen.getByRole('status')).toHaveTextContent(
      'Đã đổi mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới',
    );
  });

  it('shows no session message to a visitor who was never signed in', () => {
    renderWithProviders(<LoginForm />, {
      locale: 'vi',
      route: '/login?next=%2Fcatalogs%2Fpartners',
    });
    expect(screen.queryByText(/Phiên đăng nhập đã kết thúc/)).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
