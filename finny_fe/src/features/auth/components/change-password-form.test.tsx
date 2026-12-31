import { EApiErrorCode } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { hasUnsavedChanges } from '@/lib';
import { renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { useSessionQuery } from '../hooks';
import { authKeys } from '../queries';
import { ChangePasswordForm } from './change-password-form';

const LABELS = {
  current: 'Mật khẩu hiện tại',
  next: 'Mật khẩu mới',
  repeat: 'Nhập lại mật khẩu mới',
};
const TEMPORARY = 'Bạn đang dùng mật khẩu tạm. Hãy đổi mật khẩu trước khi tiếp tục';
const POLICY = 'Mật khẩu chưa đạt yêu cầu. Hãy dùng từ 8 đến 128 ký tự, gồm cả chữ và số';
const MISMATCH = 'Mật khẩu nhập lại không khớp. Hãy nhập lại';
const SAME = 'Mật khẩu mới trùng mật khẩu hiện tại. Hãy chọn mật khẩu khác';
const WRONG = 'Mật khẩu hiện tại không đúng. Hãy nhập lại';
const missing = (field: string): string => `Chưa nhập ${field}. Hãy nhập đủ ba ô mật khẩu`;
const CURRENT = 'old-password1';
const NEXT = 'new-password1';

/** Records every body the change-password endpoint receives. */
const answerChange = (respond: () => Response): unknown[] => {
  const bodies: unknown[] = [];
  server.use(
    http.post('*/api/auth/change-password', async ({ request }) => {
      bodies.push(await request.json());
      return respond();
    }),
  );
  return bodies;
};

/** The form under the session, as `RequireAuth` holds it. */
const SignedInForm = () => {
  useSessionQuery();
  return <ChangePasswordForm />;
};

const renderForm = async () => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, mustChangePassword: true }),
    ),
  );
  const view = renderWithProviders(<SignedInForm />, {
    locale: 'vi',
    route: '/change-password',
  });
  await screen.findByLabelText(LABELS.current);
  await waitFor(() => expect(view.queryClient.getQueryData(authKeys.session)).toBeTruthy());
  return view;
};

const paste = async (label: string, value: string): Promise<void> => {
  if (!value) return;
  await userEvent.click(screen.getByLabelText(label));
  await userEvent.paste(value);
};

const submit = async (current: string, next: string, repeat: string): Promise<void> => {
  await paste(LABELS.current, current);
  await paste(LABELS.next, next);
  await paste(LABELS.repeat, repeat);
  await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
};

describe('ChangePasswordForm', () => {
  it.each([
    ['current', '', NEXT, NEXT],
    ['next', CURRENT, '', NEXT],
    ['repeat', CURRENT, NEXT, ''],
  ] as const)(
    'names the empty %s field, marks it and sends nothing (2e)',
    async (field, current, next, repeat) => {
      const bodies = answerChange(() => new HttpResponse(null, { status: 204 }));
      await renderForm();
      await submit(current, next, repeat);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        `Chưa nhập ${LABELS[field]}. Hãy nhập đủ ba ô mật khẩu`,
      );
      expect(screen.getByLabelText(LABELS[field])).toHaveAttribute('aria-invalid', 'true');
      expect(bodies).toEqual([]);
    },
  );

  it('checks only the box being changed again (NFR 8)', async () => {
    await renderForm();
    await submit('', '', '');
    await screen.findAllByRole('alert');
    await userEvent.type(screen.getByLabelText(LABELS.current), CURRENT);

    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([
      missing(LABELS.next),
      missing(LABELS.repeat),
    ]);
    expect(screen.getByLabelText(LABELS.current)).toHaveAttribute('aria-invalid', 'false');
  });

  it('sends a current password of spaces as typed, for the server to judge (NFR 22 f)', async () => {
    const bodies = answerChange(() =>
      HttpResponse.json({ code: EApiErrorCode.CurrentPasswordWrong }, { status: 403 }),
    );
    await renderForm();
    await submit('  ', NEXT, NEXT);

    expect(await screen.findByRole('alert')).toHaveTextContent(WRONG);
    expect(bodies).toEqual([{ currentPassword: '  ', newPassword: NEXT }]);
  });

  it('reports unsaved input once a password is typed (v2.39, logout step 3)', async () => {
    await renderForm();
    expect(hasUnsavedChanges()).toBe(false);

    await userEvent.type(screen.getByLabelText(LABELS.next), 'abc12345');

    expect(hasUnsavedChanges()).toBe(true);
  });

  it.each([
    [
      'names each of the three empty boxes under it',
      ['', '', ''],
      [missing(LABELS.current), missing(LABELS.next), missing(LABELS.repeat)],
    ],
    [
      'names both new boxes when only the current one is filled in',
      [CURRENT, '', ''],
      [missing(LABELS.next), missing(LABELS.repeat)],
    ],
    [
      'judges the policy of the new password beside empty boxes',
      ['', 'abc', ''],
      [missing(LABELS.current), POLICY, missing(LABELS.repeat)],
    ],
    [
      'compares the current and the new password beside an empty repeat',
      [CURRENT, CURRENT, ''],
      [SAME, missing(LABELS.repeat)],
    ],
    [
      'compares the two new passwords beside an empty current one',
      ['', NEXT, 'new-password2'],
      [missing(LABELS.current), MISMATCH],
    ],
    ['takes a box of spaces as filled in', [' ', '   ', '    '], [POLICY, MISMATCH]],
  ] as const)('%s and sends nothing (2e, NFR 8)', async (_case, [current, next, repeat], texts) => {
    const bodies = answerChange(() => new HttpResponse(null, { status: 204 }));
    await renderForm();
    await submit(current, next, repeat);

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.map((alert) => alert.textContent)).toEqual(texts);
    const marked = Object.values(LABELS).filter(
      (label) => screen.getByLabelText(label).getAttribute('aria-invalid') === 'true',
    );
    expect(marked).toHaveLength(texts.length);
    expect(bodies).toEqual([]);
  });

  it.each([
    ['next', 'Mật khẩu mới'],
    ['repeat', 'Nhập lại mật khẩu mới'],
  ] as const)(
    'keeps 128 characters of a longer paste into the %s box and says so (NFR 8, v2.39)',
    async (box, label) => {
      await renderForm();
      await userEvent.click(screen.getByLabelText(LABELS[box]));
      await userEvent.paste(`a1${'x'.repeat(127)}`);

      expect(screen.getByLabelText(LABELS[box])).toHaveValue(`a1${'x'.repeat(126)}`);
      expect(
        await screen.findByText(`${label} tối đa 128 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại`),
      ).toBeInTheDocument();
    },
  );

  it.each([
    ['7 characters', 'abcdef1'],
    ['letters only', 'abcdefghij'],
    ['digits only', '1234567890'],
  ])(
    'refuses a new password of %s with the policy message and sends nothing (2b)',
    async (_case, next) => {
      const bodies = answerChange(() => new HttpResponse(null, { status: 204 }));
      await renderForm();
      await submit(CURRENT, next, next);

      expect(await screen.findByRole('alert')).toHaveTextContent(POLICY);
      expect(screen.getByRole('alert').textContent).toBe(POLICY);
      expect(screen.getByLabelText(LABELS.next)).toHaveAttribute('aria-invalid', 'true');
      expect(bodies).toEqual([]);
    },
  );

  it('refuses a repeat that differs and sends nothing (2c)', async () => {
    const bodies = answerChange(() => new HttpResponse(null, { status: 204 }));
    await renderForm();
    await submit(CURRENT, NEXT, 'new-password2');

    expect(await screen.findByRole('alert')).toHaveTextContent(MISMATCH);
    expect(screen.getByLabelText(LABELS.repeat)).toHaveAttribute('aria-invalid', 'true');
    expect(bodies).toEqual([]);
  });

  it('refuses a new password equal to the current one and sends nothing (2d)', async () => {
    const bodies = answerChange(() => new HttpResponse(null, { status: 204 }));
    await renderForm();
    await submit(CURRENT, CURRENT, CURRENT);

    expect(await screen.findByRole('alert')).toHaveTextContent(SAME);
    expect(bodies).toEqual([]);
  });

  it.each([
    ['8 characters', 'abcdefg1'],
    ['128 characters', `a1${'x'.repeat(126)}`],
  ])('sends a new password of %s (E01)', async (_case, next) => {
    const bodies = answerChange(() => new HttpResponse(null, { status: 204 }));
    await renderForm();
    await submit(CURRENT, next, next);

    await waitFor(() => expect(bodies).toEqual([{ currentPassword: CURRENT, newPassword: next }]));
  });

  it.each([
    ['2a', EApiErrorCode.CurrentPasswordWrong, 403, 'current', WRONG],
    ['2d', EApiErrorCode.NewPasswordSameAsCurrent, 400, 'next', SAME],
    ['2b', EApiErrorCode.ValidationFailed, 400, 'next', POLICY],
  ] as const)(
    'says the refusal of branch %s under its box, until that box changes (NFR 8)',
    async (_branch, code, status, box, text) => {
      answerChange(() => HttpResponse.json({ code }, { status }));
      const { router } = await renderForm();
      await submit(CURRENT, NEXT, NEXT);

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe(text);
      const input = screen.getByLabelText(LABELS[box]);
      expect(input.closest('[data-invalid="true"]')).toContainElement(alert);
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(router.state.location.pathname).toBe('/change-password');

      await userEvent.type(screen.getByLabelText(LABELS.repeat), 'x');
      await userEvent.type(screen.getByLabelText(LABELS.repeat), '{Backspace}');
      expect(screen.getByRole('alert')).toHaveTextContent(text);
      await userEvent.type(input, 'x');
      await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    },
  );

  it('sends the same passwords again after a refusal under a box', async () => {
    const bodies = answerChange(() =>
      HttpResponse.json({ code: EApiErrorCode.CurrentPasswordWrong }, { status: 403 }),
    );
    await renderForm();
    await submit(CURRENT, NEXT, NEXT);
    await screen.findByText(WRONG);
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]).toEqual(bodies[0]);
  });

  it.each([
    [
      'with the code to look it up by',
      { requestId: 'E20270115-0932' },
      'Hệ thống gặp lỗi, mã tra cứu E20270115-0932. Hãy thử lại hoặc gửi mã này cho quản trị viên',
    ],
    ['without a code', {}, 'Đã có lỗi xảy ra. Vui lòng thử lại.'],
  ])('tells of an unexpected failure above the boxes, %s (R17)', async (_case, body, text) => {
    const bodies = answerChange(() => HttpResponse.json(body, { status: 500 }));
    await renderForm();
    await submit(CURRENT, NEXT, NEXT);

    const message = await screen.findByText(text);
    expect(message.compareDocumentPosition(screen.getByLabelText(LABELS.current))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(screen.getByLabelText(LABELS.next)).toHaveValue(NEXT);
    expect(bodies).toHaveLength(1);
  });

  it.each([
    [
      'names the wrong passwords on the one that starts the lock',
      { code: EApiErrorCode.LoginLockStarted, retryAfterSeconds: 600, failedAttempts: 5 },
      /^Bạn đã nhập sai 5 lần\. Tài khoản bị khóa tạm đến \d{2}:\d{2}\. Hãy thử lại sau$/,
    ],
    [
      'only says until when on a try made during the lock',
      { code: EApiErrorCode.LoginLocked, retryAfterSeconds: 600 },
      /^Tài khoản đang bị khóa tạm đến \d{2}:\d{2}\. Hãy thử lại sau$/,
    ],
  ])('%s (2a)', async (_case, body, text) => {
    answerChange(() => HttpResponse.json(body, { status: 429 }));
    await renderForm();
    await submit(CURRENT, NEXT, NEXT);

    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('drops the session and opens the login page with the message after the change', async () => {
    const bodies = answerChange(() => new HttpResponse(null, { status: 204 }));
    const { router, queryClient } = await renderForm();
    await submit(CURRENT, NEXT, NEXT);

    await waitFor(() =>
      expect(router.state.location).toMatchObject({
        pathname: '/login',
        search: '?reason=password-changed',
      }),
    );
    expect(bodies).toEqual([{ currentPassword: CURRENT, newPassword: NEXT }]);
    expect(queryClient.getQueryData(authKeys.session)).toBeNull();
    const cached = JSON.stringify(
      queryClient
        .getMutationCache()
        .getAll()
        .map(({ state }) => state),
    );
    expect(cached).not.toContain(CURRENT);
    expect(cached).not.toContain(NEXT);
  });

  it.each([
    [EApiErrorCode.InvalidRefreshToken, 'session-ended'],
    [EApiErrorCode.SessionEndedByRoleChange, 'role-changed'],
  ])(
    'opens the login page with the reason and the email when the session has ended: %s (6a)',
    async (code, reason) => {
      answerChange(() => HttpResponse.json({ code }, { status: 401 }));
      const { router } = await renderForm();
      await submit(CURRENT, NEXT, NEXT);

      await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
      const { search, state } = router.state.location;
      expect(new URLSearchParams(search).get('reason')).toBe(reason);
      expect(state).toEqual({ email: sessionUserFixture.email });
    },
  );

  it('tells why the password is to be changed, with a hint and no way back (1a)', async () => {
    await renderForm();

    expect(screen.getByRole('status')).toHaveTextContent(TEMPORARY);
    expect(screen.getByText('Từ 8 đến 128 ký tự, gồm cả chữ và số')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hủy' })).not.toBeInTheDocument();
  });

  // `LeaveGuard` asks about Back and F5 then: `src/fin01-leave.test.tsx` (E16).
  it('is known to hold unsaved input once something is typed, and only then (NFR 19 g)', async () => {
    await renderForm();
    expect(hasUnsavedChanges()).toBe(false);
    await userEvent.type(screen.getByLabelText(LABELS.current), 'a');

    expect(hasUnsavedChanges()).toBe(true);
  });

  describe('the logout (1a; UC 4.1, logout steps 2 and 3)', () => {
    const ASK = 'Dữ liệu chưa lưu sẽ mất. Vẫn đăng xuất?';
    const countLogouts = (): { sent: number } => {
      const counter = { sent: 0 };
      server.use(
        http.post('*/api/auth/logout', () => {
          counter.sent += 1;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      return counter;
    };
    const askToLogOut = async (): Promise<void> =>
      userEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));

    it('leaves for the login page at once while nothing is typed (H18)', async () => {
      const logouts = countLogouts();
      const { router } = await renderForm();
      await askToLogOut();

      await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
      expect(router.state.location.search).toBe('');
      expect(logouts.sent).toBe(1);
    });

    it('stays on the form and says why when the logout could not be logged (FIN-21 E1)', async () => {
      server.use(
        http.post('*/api/auth/logout', () =>
          HttpResponse.json({ code: EApiErrorCode.AuditLogWriteFailed }, { status: 500 }),
        ),
      );
      const { router } = await renderForm();
      const path = router.state.location.pathname;

      await askToLogOut();

      expect(
        await screen.findByRole('dialog', {
          name: 'Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại',
        }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(path);
    });

    it('asks first once something is typed: "Ở lại" keeps it, "Vẫn đăng xuất" leaves (E09)', async () => {
      const logouts = countLogouts();
      const { router } = await renderForm();
      await userEvent.type(screen.getByLabelText(LABELS.current), 'a');
      await askToLogOut();
      const dialog = within(screen.getByRole('dialog', { name: ASK }));
      await userEvent.click(dialog.getByRole('button', { name: 'Ở lại' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByLabelText(LABELS.current)).toHaveValue('a');
      expect(logouts.sent).toBe(0);

      await askToLogOut();
      await userEvent.click(screen.getByRole('button', { name: 'Vẫn đăng xuất' }));
      await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
      expect(logouts.sent).toBe(1);
    });
  });
});
