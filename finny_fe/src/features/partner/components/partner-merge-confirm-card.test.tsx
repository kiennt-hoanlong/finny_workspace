import { useState } from 'react';

import { PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH } from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders } from '@/test-utils';

import { PartnerMergeConfirmCard } from './partner-merge-confirm-card';

import type { ComponentProps } from 'react';

import type { TLocale } from '@/i18n';

type TCardProps = ComponentProps<typeof PartnerMergeConfirmCard>;

const renderCard = (props: Partial<TCardProps> = {}, locale: TLocale = 'en') => {
  const onConfirm = vi.fn<TCardProps['onConfirm']>();
  const onInvalid = vi.fn<TCardProps['onInvalid']>();
  const onReject = vi.fn<TCardProps['onReject']>();
  renderWithProviders(
    <PartnerMergeConfirmCard
      isBlocked={false}
      mergedCode="DT00131"
      needsVerification={false}
      onConfirm={onConfirm}
      onInvalid={onInvalid}
      onReject={onReject}
      {...props}
    />,
    { locale },
  );
  return { onConfirm, onInvalid, onReject };
};

/** The page while the card is open: the partner kept is switched, or the identities match again. */
const ChangingCard = ({ onConfirm }: Pick<TCardProps, 'onConfirm'>) => {
  const [mergedCode, setMergedCode] = useState('DT00136');
  const [needsVerification, setNeedsVerification] = useState(true);

  return (
    <>
      <button onClick={() => setMergedCode('DT00126')} type="button">
        Keep DT00136
      </button>
      <button onClick={() => setNeedsVerification(false)} type="button">
        Identities match
      </button>
      <PartnerMergeConfirmCard
        isBlocked={false}
        mergedCode={mergedCode}
        needsVerification={needsVerification}
        onConfirm={onConfirm}
        onInvalid={vi.fn()}
        onReject={vi.fn()}
      />
    </>
  );
};

/** The page when the merge fails: the failure comes after the click. */
const FailingCard = () => {
  const [error, setError] = useState<string>();

  return (
    <PartnerMergeConfirmCard
      error={error}
      isBlocked={false}
      mergedCode="DT00131"
      needsVerification={false}
      onConfirm={() => setError('The merge failed and nothing changed. Try again')}
      onInvalid={vi.fn()}
      onReject={vi.fn()}
    />
  );
};

const CODE_LABEL = 'Type the code of the partner being merged to confirm';

describe('PartnerMergeConfirmCard', () => {
  it('merges once the code of the partner merged is typed, in any case', async () => {
    const { onConfirm } = renderCard();

    const card = screen.getByRole('region', { name: 'Confirm' });
    expect(within(card).queryByLabelText('Verification note')).not.toBeInTheDocument();
    await userEvent.type(within(card).getByLabelText(CODE_LABEL), ' dt00131 ');
    await userEvent.click(within(card).getByRole('button', { name: 'Confirm merge' }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith({ typedCode: 'DT00131' }));
  });

  it('asks for the note and the right code, word for word (exceptions 3b, 3c)', async () => {
    const { onConfirm, onInvalid } = renderCard(
      { mergedCode: 'DT00136', needsVerification: true },
      'vi',
    );

    await userEvent.type(screen.getByLabelText('Gõ mã đối tác bị gộp để xác nhận'), 'DT00135');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận gộp' }));

    expect(
      await screen.findByText(
        'Chưa nhập nội dung xác minh. Hãy nhập nội dung xác minh trước khi gộp',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Mã vừa gõ khác mã đối tác bị gộp. Hãy gõ đúng mã DT00136'),
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Không ghi số giấy tờ, số tài khoản')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onInvalid).toHaveBeenCalledOnce();
  });

  it('asks for a note of more than spaces, even with the right code (3b)', async () => {
    const { onConfirm } = renderCard({ mergedCode: 'DT00136', needsVerification: true }, 'vi');

    await userEvent.type(screen.getByLabelText('Nội dung xác minh'), '   ');
    await userEvent.type(screen.getByLabelText('Gõ mã đối tác bị gộp để xác nhận'), 'DT00136');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận gộp' }));

    expect(
      await screen.findByText(
        'Chưa nhập nội dung xác minh. Hãy nhập nội dung xác minh trước khi gộp',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Mã vừa gõ khác mã đối tác bị gộp/)).not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('sends the verification note with the code when the identities differ (2a)', async () => {
    const { onConfirm } = renderCard({ mergedCode: 'DT00136', needsVerification: true });

    await userEvent.type(screen.getByLabelText('Verification note'), ' Called both companies ');
    await userEvent.type(screen.getByLabelText(CODE_LABEL), 'DT00136');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm merge' }));

    await waitFor(() =>
      expect(onConfirm).toHaveBeenCalledWith({
        typedCode: 'DT00136',
        verificationNote: 'Called both companies',
      }),
    );
  });

  it('cuts a verification note pasted longer than the box allows, and says so (QT-38)', async () => {
    const { onConfirm } = renderCard({ mergedCode: 'DT00136', needsVerification: true }, 'vi');

    await userEvent.click(screen.getByLabelText('Nội dung xác minh'));
    await userEvent.paste('x'.repeat(PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH + 1));

    expect(
      await screen.findByText(
        'Nội dung xác minh tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
      ),
    ).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Gõ mã đối tác bị gộp để xác nhận'), 'DT00136');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận gộp' }));
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledWith({
        typedCode: 'DT00136',
        verificationNote: 'x'.repeat(PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH),
      });
    });
  });

  it('clears the code typed but keeps the note when the partner kept is switched', async () => {
    const onConfirm = vi.fn<TCardProps['onConfirm']>();
    renderWithProviders(<ChangingCard onConfirm={onConfirm} />);

    await userEvent.type(screen.getByLabelText('Verification note'), 'Called both companies');
    await userEvent.type(screen.getByLabelText(CODE_LABEL), 'DT00135');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm merge' }));
    expect(await screen.findByText(/Type DT00136$/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep DT00136' }));

    expect(screen.getByLabelText('Verification note')).toHaveValue('Called both companies');
    expect(screen.getByLabelText(CODE_LABEL)).toHaveValue('');
    expect(screen.queryByText(/This is not the code/)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(CODE_LABEL), 'DT00126');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm merge' }));

    await waitFor(() =>
      expect(onConfirm).toHaveBeenCalledWith({
        typedCode: 'DT00126',
        verificationNote: 'Called both companies',
      }),
    );
  });

  it('does not send a note whose box went away when the identities match again', async () => {
    const onConfirm = vi.fn<TCardProps['onConfirm']>();
    renderWithProviders(<ChangingCard onConfirm={onConfirm} />);

    await userEvent.type(screen.getByLabelText('Verification note'), 'Called both companies');
    await userEvent.click(screen.getByRole('button', { name: 'Identities match' }));
    expect(screen.queryByLabelText('Verification note')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(CODE_LABEL), 'DT00136');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm merge' }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledOnce());
    expect(onConfirm.mock.lastCall?.[0].verificationNote).toBeUndefined();
  });

  it('locks the merge but not the rejection when the two differ in "Công ty trong nhóm" (2c)', async () => {
    const { onConfirm, onReject } = renderCard({ isBlocked: true });

    expect(screen.getByRole('button', { name: 'Confirm merge' })).toBeDisabled();
    // Enter in the box would submit the form if the lock lived only on the mouse path.
    await userEvent.type(screen.getByLabelText(CODE_LABEL), 'DT00131{Enter}');
    await userEvent.click(screen.getByRole('button', { name: 'Not the same party' }));

    expect(onReject).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('warns on the merge button that a merge cannot be undone', () => {
    renderCard();

    expect(screen.getByText('A merge cannot be undone')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm merge' })).toHaveAccessibleDescription(
      'A merge cannot be undone',
    );
  });

  it('holds the buttons while the merge is on its way, and shows why it failed', () => {
    renderCard({ isPending: true, error: 'The merge failed and nothing changed. Try again' });

    expect(screen.getByRole('button', { name: 'Confirm merge' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Not the same party' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'The merge failed and nothing changed. Try again',
    );
  });

  it('says on its button that the merge is on its way', () => {
    renderCard({ isPending: true, isConfirming: true });

    expect(screen.getByRole('button', { name: 'Merging…' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Confirm merge' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Not the same party' })).toBeDisabled();
  });

  it('holds both buttons from the click itself, while the form is checked', async () => {
    const { onConfirm, onReject } = renderCard();
    await userEvent.type(screen.getByLabelText(CODE_LABEL), 'DT00131');
    const confirm = screen.getByRole('button', { name: 'Confirm merge' });

    fireEvent.click(confirm);

    // The check takes a moment: a second click within it finds the buttons held.
    expect(confirm).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Not the same party' })).toBeDisabled();
    fireEvent.click(confirm);
    // Once the merge is handed over, the page holds the buttons (`isPending`).
    await waitFor(() => expect(confirm).toBeEnabled());
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onReject).not.toHaveBeenCalled();
  });

  it('moves the focus to why the command failed as it shows, the button clicked being held', async () => {
    renderWithProviders(<FailingCard />);
    await userEvent.type(screen.getByLabelText(CODE_LABEL), 'DT00131');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm merge' }));

    // The frame around the alert, not the alert: a screen reader reads the alert once.
    expect((await screen.findByRole('alert')).parentElement).toHaveFocus();
  });
});
