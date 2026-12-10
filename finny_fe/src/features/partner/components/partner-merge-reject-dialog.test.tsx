import { useState } from 'react';

import { PARTNER_MERGE_REJECT_REASON_MAX_LENGTH } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders, stubModalDialogs } from '@/test-utils';

import { PartnerMergeRejectDialog } from './partner-merge-reject-dialog';

import type { ComponentProps } from 'react';

import type { TLocale } from '@/i18n';

type TDialogProps = ComponentProps<typeof PartnerMergeRejectDialog>;

const renderDialog = (props: Partial<TDialogProps> = {}, locale: TLocale = 'en') => {
  const onReject = vi.fn<TDialogProps['onReject']>();
  const onDismiss = vi.fn<TDialogProps['onDismiss']>();
  renderWithProviders(
    <PartnerMergeRejectDialog onDismiss={onDismiss} onReject={onReject} {...props} />,
    { locale },
  );
  return { onReject, onDismiss };
};

/** The page when the rejection fails: the dialog is open first, the failure comes after "Save". */
const FailingDialog = () => {
  const [error, setError] = useState<string>();

  return (
    <PartnerMergeRejectDialog
      error={error}
      onDismiss={vi.fn()}
      onReject={() => setError('Something went wrong. Please try again.')}
    />
  );
};

beforeAll(stubModalDialogs);

describe('PartnerMergeRejectDialog', () => {
  it('saves nothing without a reason, and says so word for word (exception 3a)', async () => {
    const { onReject } = renderDialog({}, 'vi');

    const dialog = screen.getByRole('dialog', { name: 'Không phải một đối tượng' });
    expect(dialog).toHaveAccessibleDescription(
      'Hai đối tác giữ nguyên, cặp này được ghi nhớ và hệ thống không gợi ý lại.',
    );
    await userEvent.type(screen.getByLabelText('Lý do'), '   ');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Chưa nhập lý do từ chối. Hãy nhập lý do')).toBeInTheDocument();
    expect(screen.getByLabelText('Lý do')).toHaveAttribute('aria-invalid', 'true');
    expect(onReject).not.toHaveBeenCalled();
  });

  it('saves the reason without the spaces around it', async () => {
    const { onReject } = renderDialog();

    await userEvent.type(screen.getByLabelText('Reason'), '  Two companies, one trading name ');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onReject).toHaveBeenCalledWith('Two companies, one trading name'));
  });

  it('saves nothing when the reason is longer than the box allows', async () => {
    const { onReject } = renderDialog();

    await userEvent.click(screen.getByLabelText('Reason'));
    await userEvent.paste('x'.repeat(PARTNER_MERGE_REJECT_REASON_MAX_LENGTH + 1));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('This is longer than the box allows')).toBeInTheDocument();
    expect(onReject).not.toHaveBeenCalled();
  });

  it('closes without saving on "Cancel" and on Escape', async () => {
    const { onReject, onDismiss } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(onReject).not.toHaveBeenCalled();
  });

  it('holds "Save", saying so, while the rejection is saved; still closes, and shows why it failed', async () => {
    const { onReject, onDismiss } = renderDialog({
      isPending: true,
      error: 'Someone else changed the data. Reload the page',
    });

    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Someone else changed the data. Reload the page',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(onReject).not.toHaveBeenCalled();
  });

  it('holds "Save" from the click itself, while the reason is checked', async () => {
    const { onReject } = renderDialog();
    await userEvent.type(screen.getByLabelText('Reason'), 'Two companies, one trading name');
    const save = screen.getByRole('button', { name: 'Save' });

    fireEvent.click(save);

    // The check takes a moment: a second click within it finds "Save" held.
    expect(save).toBeDisabled();
    fireEvent.click(save);
    await waitFor(() => expect(save).toBeEnabled());
    expect(onReject).toHaveBeenCalledOnce();
  });

  it('moves the focus to why the rejection failed as it shows, "Save" being held', async () => {
    renderWithProviders(<FailingDialog />);
    await userEvent.type(screen.getByLabelText('Reason'), 'Two companies, one trading name');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    // The frame around the alert, not the alert: a screen reader reads the alert once.
    expect((await screen.findByRole('alert')).parentElement).toHaveFocus();
  });
});
