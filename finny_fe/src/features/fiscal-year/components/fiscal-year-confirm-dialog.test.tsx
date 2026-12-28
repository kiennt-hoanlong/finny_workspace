import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { focusAsOpened, renderWithProviders, stubModalDialogs } from '@/test-utils';

import { FiscalYearConfirmDialog } from './fiscal-year-confirm-dialog';

const renderDialog = () => {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  renderWithProviders(
    <FiscalYearConfirmDialog
      isDestructive
      isOpen
      cancelLabel="Không"
      confirmLabel="Xóa"
      onCancel={onClose}
      onConfirm={onConfirm}
      question="Xóa năm tài chính 2027?"
    />,
    { locale: 'vi' },
  );
  const dialog = screen.getByRole('dialog', { name: 'Xóa năm tài chính 2027?' });
  return { onConfirm, onClose, dialog };
};

describe('FiscalYearConfirmDialog (FIN-02 QT-93 d)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('US-14 H05 opens on "Không": Enter only closes', async () => {
    const { onConfirm, onClose, dialog } = renderDialog();
    expect(focusAsOpened(dialog)).toBe(within(dialog).getByRole('button', { name: 'Không' }));

    await userEvent.keyboard('{Enter}');

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('US-14 H05 a press of the button does it, once', async () => {
    const { onConfirm, onClose, dialog } = renderDialog();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});
