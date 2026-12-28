import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { focusAsOpened, renderWithProviders, stubModalDialogs } from '@/test-utils';

import { ConfirmQuestionDialog } from './confirm-question-dialog';

const renderDialog = () => {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  renderWithProviders(
    <ConfirmQuestionDialog
      isDestructive
      isOpen
      confirmLabel="Xóa"
      onCancel={onClose}
      onConfirm={onConfirm}
      question="Xóa loại tiền USD?"
    />,
    { locale: 'vi' },
  );
  const dialog = screen.getByRole('dialog', { name: 'Xóa loại tiền USD?' });
  return { onConfirm, onClose, dialog };
};

describe('ConfirmQuestionDialog (FIN-02 QT-93 d)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('US-03 H114 opens on "Không": Enter only closes', async () => {
    const { onConfirm, onClose, dialog } = renderDialog();
    expect(focusAsOpened(dialog)).toBe(within(dialog).getByRole('button', { name: 'Không' }));

    await userEvent.keyboard('{Enter}');

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('US-03 H114 a press of the button does it, once', async () => {
    const { onConfirm, onClose, dialog } = renderDialog();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});
