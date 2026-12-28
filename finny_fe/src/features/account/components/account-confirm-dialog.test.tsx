import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { focusAsOpened, renderWithProviders, stubModalDialogs } from '@/test-utils';

import { AccountConfirmDialog } from './account-confirm-dialog';

const renderDialog = () => {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  renderWithProviders(
    <AccountConfirmDialog
      isOpen
      confirmLabel="Ngừng dùng"
      description="Tài khoản không chọn được ở bút toán mới"
      error={null}
      isPending={false}
      onClose={onClose}
      onConfirm={onConfirm}
      title="Ngừng dùng tài khoản 6427?"
    />,
    { locale: 'vi' },
  );
  const dialog = screen.getByRole('dialog', { name: 'Ngừng dùng tài khoản 6427?' });
  return { onConfirm, onClose, dialog };
};

describe('AccountConfirmDialog (FIN-02 QT-93 d)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('US-14 H04 opens on "Không": Enter only closes', async () => {
    const { onConfirm, onClose, dialog } = renderDialog();
    expect(focusAsOpened(dialog)).toBe(within(dialog).getByRole('button', { name: 'Không' }));

    await userEvent.keyboard('{Enter}');

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('US-14 H04 a press of the button does it, once', async () => {
    const { onConfirm, onClose, dialog } = renderDialog();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng dùng' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});
