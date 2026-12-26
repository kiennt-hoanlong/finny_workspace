import { CONFIRM_PASSWORD_HEADER, EApiErrorCode } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { z } from 'zod';

import { apiClient, composeConfirmPasswordHeaders } from '@/lib';
import { renderWithProviders, server } from '@/test-utils';

import { usePasswordConfirmation } from '../use-password-confirmation';
import { ConfirmPasswordDialog } from './confirm-password-dialog';

const WRONG = 'Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn';
const savedSchema = z.object({ id: z.string() });

const unlockUser = async (userId: string, password: string): Promise<z.infer<typeof savedSchema>> =>
  apiClient(`/users/${userId}/unlock`, savedSchema, {
    method: 'POST',
    body: '{}',
    headers: composeConfirmPasswordHeaders(password),
  });

/** A sensitive action as a later story will write it: the only consumer for now. */
const UnlockUserButton = ({ onSaved }: { onSaved: (id: string) => void }) => {
  const confirmation = usePasswordConfirmation({
    mutationFn: unlockUser,
    onSuccess: ({ id }) => onSaved(id),
  });
  return (
    <>
      <button onClick={() => confirmation.ask('u-9')} type="button">
        unlock
      </button>
      <ConfirmPasswordDialog {...confirmation.dialog} />
    </>
  );
};

const answerUnlock = (respond: () => Response): (string | null)[] => {
  const passwords: (string | null)[] = [];
  server.use(
    http.post('*/api/backend/users/u-9/unlock', ({ request }) => {
      passwords.push(request.headers.get(CONFIRM_PASSWORD_HEADER));
      return respond();
    }),
  );
  return passwords;
};

const renderAction = () => {
  const onSaved = vi.fn();
  const view = renderWithProviders(<UnlockUserButton onSaved={onSaved} />, { locale: 'vi' });
  return { ...view, onSaved };
};

const confirmWith = async (password: string): Promise<void> => {
  await userEvent.type(screen.getByLabelText('Mật khẩu hiện tại'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
};

describe('ConfirmPasswordDialog', () => {
  it('runs the action with the password in the confirmation header, then closes (H09)', async () => {
    const passwords = answerUnlock(() => HttpResponse.json({ id: 'u-9' }));
    const { onSaved } = renderAction();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'unlock' }));
    expect(screen.getByRole('dialog', { name: 'Xác nhận bằng mật khẩu' })).toBeInTheDocument();
    await confirmWith('password123');
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('u-9'));
    expect(passwords).toEqual(['password123']);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('cannot be confirmed with an empty password (2f)', async () => {
    renderAction();
    await userEvent.click(screen.getByRole('button', { name: 'unlock' }));
    expect(screen.getByRole('button', { name: 'Xác nhận' })).toBeDisabled();
  });

  it('stays open and says so when the password is wrong (2f, R06)', async () => {
    answerUnlock(() =>
      HttpResponse.json({ code: EApiErrorCode.PasswordConfirmationWrong }, { status: 403 }),
    );
    const { onSaved } = renderAction();
    await userEvent.click(screen.getByRole('button', { name: 'unlock' }));
    await confirmWith('wrong-password');
    expect(await screen.findByText(WRONG)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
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
  ])('%s (E06)', async (_case, body, text) => {
    answerUnlock(() => HttpResponse.json(body, { status: 429 }));
    renderAction();
    await userEvent.click(screen.getByRole('button', { name: 'unlock' }));
    await confirmWith('password123');
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('forgets the password and the refusal when it is cancelled and opened again', async () => {
    const passwords = answerUnlock(() =>
      HttpResponse.json({ code: EApiErrorCode.PasswordConfirmationWrong }, { status: 403 }),
    );
    const { queryClient } = renderAction();
    await userEvent.click(screen.getByRole('button', { name: 'unlock' }));
    await confirmWith('wrong-password');
    await screen.findByText(WRONG);
    expect(screen.queryByRole('button', { name: 'Hủy' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'unlock' }));
    expect(screen.getByLabelText('Mật khẩu hiện tại')).toHaveValue('');
    expect(screen.queryByText(WRONG)).not.toBeInTheDocument();
    expect(passwords).toEqual(['wrong-password']);
    const cached = JSON.stringify(
      queryClient
        .getMutationCache()
        .getAll()
        .map(({ state }) => state),
    );
    expect(cached).not.toContain('wrong-password');
  });
});
