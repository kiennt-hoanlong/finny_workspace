import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders, stubModalDialogs } from '@/test-utils';

import { PartnerConfirmDialog } from './partner-confirm-dialog';

stubModalDialogs();

const renderDialog = (props: Partial<Parameters<typeof PartnerConfirmDialog>[0]> = {}) => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  renderWithProviders(
    <PartnerConfirmDialog
      cancelLabel="No"
      confirmLabel="Delete"
      description="It cannot be restored"
      isPending={false}
      onCancel={onCancel}
      onConfirm={onConfirm}
      pendingLabel="Deleting…"
      title="Delete DT00125?"
      tone="destructive"
      {...props}
    />,
  );
  return { onConfirm, onCancel };
};

describe('PartnerConfirmDialog', () => {
  it('asks, then confirms or cancels', async () => {
    const user = userEvent.setup();
    const { onConfirm, onCancel } = renderDialog();

    expect(screen.getByRole('dialog', { name: 'Delete DT00125?' })).toHaveAccessibleDescription(
      'It cannot be restored',
    );
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    await user.click(screen.getByRole('button', { name: 'No' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('closes on Escape while nothing is sent', () => {
    const { onCancel } = renderDialog();

    fireEvent.keyDown(document.body, { key: 'Escape' });

    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('waits for the request it sent: no button, no Escape', () => {
    const { onConfirm, onCancel } = renderDialog({ isPending: true });

    expect(screen.getByRole('button', { name: 'Deleting…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'No' })).toBeDisabled();
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));

    expect(onCancel).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('keeps the confirm button off when told to, and Cancel still works', async () => {
    const user = userEvent.setup();
    const { onConfirm, onCancel } = renderDialog({ isConfirmDisabled: true });

    const confirm = screen.getByRole('button', { name: 'Delete' });
    expect(confirm).toBeDisabled();
    await user.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'No' }));
    expect(onCancel).toHaveBeenCalledOnce();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it('shows why the last try failed and stays open', () => {
    renderDialog({ error: { title: 'The partner was not deleted', text: 'Try again' } });

    expect(screen.getByRole('dialog')).toHaveTextContent('The partner was not deleted');
    expect(screen.getByRole('dialog')).toHaveTextContent('Try again');
  });
});
