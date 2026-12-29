import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { NetworkError } from '@/lib';
import { renderWithProviders, stubModalDialogs } from '@/test-utils';

import { PartnerCodeChangeWithdrawDialog } from './partner-code-change-withdraw-dialog';

interface IDialogState {
  isPending?: boolean;
  error?: unknown;
}

/** The dialog of design 4.10, step 2: the request to change DT00126 to DT00200. */
const renderDialog = ({ isPending = false, error }: IDialogState = {}) => {
  const onConfirm = vi.fn();
  const onDismiss = vi.fn();
  renderWithProviders(
    <PartnerCodeChangeWithdrawDialog
      companyName="Hoàn Long"
      error={error}
      isPending={isPending}
      newCode="DT00200"
      oldCode="DT00126"
      onConfirm={onConfirm}
      onDismiss={onDismiss}
    />,
    { locale: 'vi' },
  );
  return { onConfirm, onDismiss };
};

beforeAll(stubModalDialogs);

describe('PartnerCodeChangeWithdrawDialog', () => {
  it('asks with both codes and says what happens to the partner, as the design writes it', () => {
    renderDialog();

    const dialog = screen.getByRole('dialog', {
      name: 'Rút đề nghị đổi mã DT00126 thành DT00200?',
    });
    expect(dialog).toHaveAccessibleDescription(
      'Mã đối tác giữ nguyên DT00126. Muốn đổi mã thì gửi yêu cầu mới.',
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('leaves the request as it is on "Không" and on Escape', async () => {
    const { onConfirm, onDismiss } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Không' }));
    await userEvent.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('withdraws on "Rút đề nghị"', async () => {
    const { onConfirm, onDismiss } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Rút đề nghị' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('waits for the withdrawal it sent: no button, no Escape', () => {
    const { onDismiss } = renderDialog({ isPending: true });

    expect(screen.getByRole('button', { name: 'Đang rút…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Không' })).toBeDisabled();
    // The key never reaches the browser, which would close the dialog.
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('says why the withdrawal failed and lets the user try again', () => {
    renderDialog({ error: new NetworkError() });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.',
    );
    expect(screen.getByRole('button', { name: 'Rút đề nghị' })).toBeEnabled();
  });
});
