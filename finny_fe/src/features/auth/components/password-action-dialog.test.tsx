import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders } from '@/test-utils';

import { PasswordActionDialog } from './password-action-dialog';

const PASSWORD = 'Mật khẩu hiện tại';

const renderDialog = () => {
  const onConfirm = vi.fn();
  renderWithProviders(
    <PasswordActionDialog
      isOpen
      attemptedAt={0}
      description="Lưu thay đổi của ma trận quyền?"
      error={null}
      isPending={false}
      onCancel={vi.fn()}
      onConfirm={onConfirm}
      title="Lưu ma trận quyền"
    />,
    { locale: 'vi' },
  );
  return onConfirm;
};

describe('PasswordActionDialog', () => {
  it('shows and hides the password typed, without sending it (mục 6 dòng 22 f, H31)', async () => {
    const onConfirm = renderDialog();
    const box = screen.getByLabelText(PASSWORD);
    await userEvent.type(box, 'password123');
    expect(box).toHaveAttribute('type', 'password');

    await userEvent.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));
    expect(box).toHaveAttribute('type', 'text');
    expect(box).toHaveValue('password123');

    await userEvent.click(screen.getByRole('button', { name: 'Ẩn mật khẩu' }));
    expect(box).toHaveAttribute('type', 'password');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('is still sent by Enter in the box, and described by the deed', async () => {
    const onConfirm = renderDialog();
    const box = screen.getByLabelText(PASSWORD);
    expect(box).toHaveAccessibleDescription(/^Lưu ma trận quyền cần nhập lại mật khẩu/);

    await userEvent.type(box, 'password123{Enter}');

    expect(onConfirm).toHaveBeenCalledWith('password123');
  });
});
