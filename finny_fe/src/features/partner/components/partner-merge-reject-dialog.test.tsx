import { useState } from 'react';

import { PARTNER_MERGE_REJECT_REASON_MAX_LENGTH } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders, stubModalDialogs } from '@/test-utils';

import { PartnerMergeRejectDialog } from './partner-merge-reject-dialog';

import type { ComponentProps } from 'react';

import type { TLocale } from '@/i18n';

type TDialogProps = ComponentProps<typeof PartnerMergeRejectDialog>;

const REJECT = 'Reject the suggestion';

const renderDialog = (props: Partial<TDialogProps> = {}, locale: TLocale = 'en') => {
  const onReject = vi.fn<TDialogProps['onReject']>();
  const onDismiss = vi.fn<TDialogProps['onDismiss']>();
  renderWithProviders(
    <PartnerMergeRejectDialog onDismiss={onDismiss} onReject={onReject} {...props} />,
    { locale },
  );
  return { onReject, onDismiss };
};

/** The page when the rejection fails: the dialog is open first, the failure comes after the click. */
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

    const dialog = screen.getByRole('dialog', { name: 'Từ chối đề xuất gộp' });
    expect(dialog).toHaveAccessibleDescription(
      'Hai đối tác giữ nguyên, cặp này được ghi nhớ và hệ thống không gợi ý lại.',
    );
    expect(screen.getByRole('button', { name: 'Không' })).toBeEnabled();
    await userEvent.type(screen.getByLabelText('Lý do'), '   ');
    await userEvent.click(screen.getByRole('button', { name: 'Từ chối đề xuất' }));

    expect(await screen.findByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeInTheDocument();
    expect(screen.getByLabelText('Lý do')).toHaveAttribute('aria-invalid', 'true');
    expect(onReject).not.toHaveBeenCalled();
  });

  it('saves the reason without the spaces around it', async () => {
    const { onReject } = renderDialog();

    await userEvent.type(screen.getByLabelText('Reason'), '  Two companies, one trading name ');
    await userEvent.click(screen.getByRole('button', { name: REJECT }));

    await waitFor(() => expect(onReject).toHaveBeenCalledWith('Two companies, one trading name'));
  });

  it('cuts a reason pasted longer than the box allows, and says so (MSG-CHUNG-20)', async () => {
    const { onReject } = renderDialog({}, 'vi');

    await userEvent.click(screen.getByLabelText('Lý do'));
    await userEvent.paste('x'.repeat(PARTNER_MERGE_REJECT_REASON_MAX_LENGTH + 1));

    expect(
      await screen.findByText('Lý do tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Từ chối đề xuất' }));
    await waitFor(() => {
      expect(onReject).toHaveBeenCalledWith('x'.repeat(PARTNER_MERGE_REJECT_REASON_MAX_LENGTH));
    });
  });

  it('closes without saving on "No" and on Escape', async () => {
    const { onReject, onDismiss } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'No' }));
    await userEvent.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(onReject).not.toHaveBeenCalled();
  });

  it('holds its button, saying so, while the rejection is saved; still closes, and shows why it failed', async () => {
    const { onReject, onDismiss } = renderDialog({
      isPending: true,
      error: 'Someone else changed the data. Reload the page',
    });

    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: REJECT })).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Someone else changed the data. Reload the page',
    );
    await userEvent.click(screen.getByRole('button', { name: 'No' }));
    await userEvent.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(onReject).not.toHaveBeenCalled();
  });

  it('holds its button from the click itself, while the reason is checked', async () => {
    const { onReject } = renderDialog();
    await userEvent.type(screen.getByLabelText('Reason'), 'Two companies, one trading name');
    const reject = screen.getByRole('button', { name: REJECT });

    fireEvent.click(reject);

    // The check takes a moment: a second click within it finds the button held.
    expect(reject).toBeDisabled();
    fireEvent.click(reject);
    await waitFor(() => expect(reject).toBeEnabled());
    expect(onReject).toHaveBeenCalledOnce();
  });

  it('drops why the rejection failed once it asks for the reason itself', async () => {
    renderWithProviders(<FailingDialog />);
    await userEvent.type(screen.getByLabelText('Reason'), 'Two companies, one trading name');
    await userEvent.click(screen.getByRole('button', { name: REJECT }));
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText('Reason'));
    await userEvent.click(screen.getByRole('button', { name: REJECT }));

    expect(await screen.findByText('Reason is missing. Enter Reason')).toBeInTheDocument();
    expect(screen.queryByText('Something went wrong. Please try again.')).not.toBeInTheDocument();
  });

  it('moves the focus to why the rejection failed as it shows, the button being held', async () => {
    renderWithProviders(<FailingDialog />);
    await userEvent.type(screen.getByLabelText('Reason'), 'Two companies, one trading name');
    await userEvent.click(screen.getByRole('button', { name: REJECT }));

    // The frame around the alert, not the alert: a screen reader reads the alert once.
    expect((await screen.findByRole('alert')).parentElement).toHaveFocus();
  });
});
