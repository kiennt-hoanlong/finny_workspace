import { EApiErrorCode } from '@finny/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { useSessionQuery } from '@/features/auth';
import { renderWithProviders, server, stubModalDialogs } from '@/test-utils';

import { ChangePasswordDialog } from './change-password-dialog';

import type { TLocale } from '@/i18n';

const CURRENT = 'old-password1';
const NEXT = 'new-password1';
const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';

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

/** The dialog over a page of a signed-in user, which came from the home page. */
const ProfileStandIn = ({ onClose }: { onClose: () => void }) =>
  useSessionQuery().data ? <ChangePasswordDialog onClose={onClose} /> : null;

const renderDialog = async (locale: TLocale = 'vi') => {
  const onClose = vi.fn();
  const view = renderWithProviders(<ProfileStandIn onClose={onClose} />, { locale, route: '/' });
  await act(async () => view.router.navigate('/profile'));
  const name = locale === 'vi' ? 'Đổi mật khẩu' : 'Change password';
  const dialog = await screen.findByRole('dialog', { name });
  return { ...view, onClose, dialog: within(dialog) };
};

const getBoxes = () => ({
  current: screen.getByLabelText('Mật khẩu hiện tại'),
  next: screen.getByLabelText('Mật khẩu mới'),
  repeat: screen.getByLabelText('Nhập lại mật khẩu mới'),
});

const fillIn = async (): Promise<void> => {
  const boxes = getBoxes();
  await userEvent.type(boxes.current, CURRENT);
  await userEvent.type(boxes.next, NEXT);
  await userEvent.type(boxes.repeat, NEXT);
};

const pressSave = async (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
const pressCancel = async (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
const pressEscape = async (): Promise<void> => {
  await userEvent.keyboard('{Escape}');
};
const answerQuestion = async (name: string): Promise<void> =>
  userEvent.click(
    within(screen.getByRole('dialog', { name: LEAVE })).getByRole('button', { name }),
  );

describe('ChangePasswordDialog', () => {
  beforeAll(stubModalDialogs);

  it('has the parts of the design, in the order of Tab (H13, Figma 739:82245)', async () => {
    const { dialog } = await renderDialog();

    expect(
      dialog.getByText('Đổi xong, mọi phiên của bạn kết thúc, kể cả phiên đang dùng.'),
    ).toBeInTheDocument();
    Object.values(getBoxes()).forEach((box) => expect(box).toHaveValue(''));
    expect(dialog.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Hiện mật khẩu',
      'Hiện mật khẩu',
      'Hiện mật khẩu',
      'Hủy',
      'Lưu',
    ]);
    expect(dialog.queryByText(/mật khẩu tạm/)).not.toBeInTheDocument();
  });

  it.each([
    ['Hủy', pressCancel],
    ['Esc', pressEscape],
  ])('closes at once on %s while nothing is typed (H14)', async (_way, close) => {
    const { onClose } = await renderDialog();
    await close();

    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
  });

  it.each([
    ['Hủy', pressCancel],
    ['Esc', pressEscape],
  ])('asks on %s once something is typed (E08, MSG-CHUNG-37)', async (_way, close) => {
    const { onClose } = await renderDialog();
    await userEvent.type(getBoxes().next, 'a');
    await close();
    await answerQuestion('Ở lại');

    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
    expect(getBoxes().next).toHaveValue('a');
    expect(onClose).not.toHaveBeenCalled();

    await pressCancel();
    await answerQuestion('Vẫn rời đi');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('lets Back leave the page while nothing is typed (E10)', async () => {
    const { router } = await renderDialog();
    await act(async () => router.navigate(-1));

    expect(router.state.location.pathname).toBe('/');
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
  });

  it('asks on Back once something is typed (E10)', async () => {
    const { router, onClose } = await renderDialog();
    await userEvent.type(getBoxes().current, 'a');
    await act(async () => router.navigate(-1));
    await answerQuestion('Ở lại');

    expect(router.state.location.pathname).toBe('/profile');
    expect(getBoxes().current).toHaveValue('a');
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();

    await act(async () => router.navigate(-1));
    await answerQuestion('Vẫn rời đi');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    [
      'a wrong current password (R01)',
      { code: EApiErrorCode.CurrentPasswordWrong },
      403,
      /^Mật khẩu hiện tại không đúng\. Hãy nhập lại$/,
    ],
    [
      'the lock (R02)',
      { code: EApiErrorCode.LoginLocked, retryAfterSeconds: 600 },
      429,
      /^Tài khoản đang bị khóa tạm đến \d{2}:\d{2}\. Hãy thử lại sau$/,
    ],
    ['an unexpected failure (R17)', { requestId: 'E-1' }, 500, /mã tra cứu E-1/],
  ])('stays open with what was typed and says %s', async (_case, body, status, text) => {
    const bodies = answerChange(() => HttpResponse.json(body, { status }));
    const { dialog, onClose } = await renderDialog();
    await fillIn();
    await pressSave();

    expect(await dialog.findByText(text)).toBeInTheDocument();
    expect(getBoxes().current).toHaveValue(CURRENT);
    expect(getBoxes().repeat).toHaveValue(NEXT);
    expect(onClose).not.toHaveBeenCalled();
    expect(bodies).toHaveLength(1);
  });

  it('cannot be closed while the change is on its way', async () => {
    let answer = (): void => {};
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.post('*/api/auth/change-password', async () => {
        await held;
        return HttpResponse.json({ code: EApiErrorCode.CurrentPasswordWrong }, { status: 403 });
      }),
    );
    const { onClose } = await renderDialog();
    await fillIn();
    await pressSave();

    expect(screen.getByRole('button', { name: 'Hủy' })).toBeDisabled();
    // Held at the key: Chromium closes a dialog that refuses its `cancel` a few times in a row.
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    expect(onClose).not.toHaveBeenCalled();

    answer();
    expect(
      await screen.findByText('Mật khẩu hiện tại không đúng. Hãy nhập lại'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hủy' })).toBeEnabled();
  });

  it('opens the login page after the change, sent with Enter, asking nothing (H15)', async () => {
    const bodies = answerChange(() => new HttpResponse(null, { status: 204 }));
    const { router } = await renderDialog();
    await fillIn();
    await userEvent.keyboard('{Enter}');

    await waitFor(() =>
      expect(router.state.location).toMatchObject({
        pathname: '/login',
        search: '?reason=password-changed',
      }),
    );
    expect(bodies).toEqual([{ currentPassword: CURRENT, newPassword: NEXT }]);
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
  });

  it('opens the login page, which leads back to the profile, when the session has ended (R19)', async () => {
    answerChange(() => HttpResponse.json({}, { status: 401 }));
    const { router } = await renderDialog();
    await fillIn();
    await pressSave();

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toBe('?reason=session-ended&next=%2Fprofile');
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
  });

  it('is in English as well (E12)', async () => {
    const { dialog } = await renderDialog('en');

    expect(
      dialog.getByText('Once it is changed, all of your sessions end, including this one.'),
    ).toBeInTheDocument();
    await userEvent.type(dialog.getByLabelText('New password'), 'a');
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await dialog.findAllByText(/is missing\. Fill in all three/)).toHaveLength(2);
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(
      screen.getByRole('dialog', { name: 'Unsaved data will be lost. Leave anyway?' }),
    ).toBeInTheDocument();
  });
});
