import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders, stubModalDialogs } from '@/test-utils';

import { ApprovalSendDialog } from './approval-send-dialog';

const REFUSAL = 'Yêu cầu bị từ chối';

describe('ApprovalSendDialog', () => {
  beforeAll(stubModalDialogs);

  it('drops the refusal of an earlier send once the reason is emptied (FIN-02 US-03 R137)', async () => {
    const send = vi.fn(async () => Promise.reject(new Error('refused')));
    renderWithProviders(
      <ApprovalSendDialog
        describeError={() => REFUSAL}
        onCancel={vi.fn()}
        onSent={vi.fn()}
        send={send}
        summary="Thêm nguồn tiền"
      />,
      { locale: 'vi' },
    );
    const reason = screen.getByRole('textbox', { name: /^Lý do/ });
    await userEvent.type(reason, 'Mở tài khoản mới');
    await userEvent.click(screen.getByRole('button', { name: 'Gửi' }));
    expect(await screen.findByText(REFUSAL)).toBeInTheDocument();

    await userEvent.clear(reason);
    await userEvent.click(screen.getByRole('button', { name: 'Gửi' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/^Chưa nhập/);
    expect(screen.queryByText(REFUSAL)).not.toBeInTheDocument();
    expect(send).toHaveBeenCalledTimes(1);
  });
});
