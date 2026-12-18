import { EJournalEntryStatus, EJournalIssueCode, EJournalIssueSeverity } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ApiError } from '@/lib';
import { accountingLookupsFixture, journalEntryFixture, renderWithProviders } from '@/test-utils';

import { toSavedEntryFormValues } from './entry-source';
import { JournalEntryForm } from './journal-entry-form';

import type { IJournalEntryInput } from '@finny/shared';

/** A posted entry, as "Sửa bút toán" (UF-2) opens it. */
const posted = {
  ...journalEntryFixture,
  status: EJournalEntryStatus.Posted,
  documentNumber: 'PKT-2027-00007',
};

const renderAmendForm = (saveError: unknown = null) => {
  const onSave = vi.fn<(input: IJournalEntryInput, intent: 'amend') => void>();
  renderWithProviders(
    <JournalEntryForm<'amend'>
      defaultValues={toSavedEntryFormValues(posted)}
      generalInfoExtra={<input aria-label="Lý do sửa" />}
      isSaving={false}
      lockedFields={['documentTypeId', 'documentNumber']}
      lookups={accountingLookupsFixture}
      onSave={onSave}
      saveError={saveError}
      submitIntent="amend"
      renderActions={({ save, isBusy }) => (
        <button disabled={isBusy} onClick={save('amend')} type="button">
          Lưu
        </button>
      )}
    />,
    { locale: 'vi', route: '/ledger/entries/je-1/amend' },
  );
  return onSave;
};

describe('JournalEntryForm', () => {
  it('keeps the locked boxes, adds the box of the page and hands it the entry made', async () => {
    const onSave = renderAmendForm();

    const number = await screen.findByRole('textbox', { name: 'Số chứng từ' });
    expect(number).toHaveValue('PKT-2027-00007');
    expect(number).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Loại chứng từ' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Dùng số hệ thống' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Lý do sửa' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu nháp' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const [input, intent] = onSave.mock.calls[0] ?? [];
    expect(intent).toBe('amend');
    expect(input).toMatchObject({
      documentTypeId: 'dt-pkt',
      expectedDocumentNumber: null,
      lines: [{ id: 'jl-1' }, { id: 'jl-2' }],
    });
  });

  it('marks what the page was told the save was refused for', async () => {
    const error = new ApiError(422, 'Refused', {
      code: 'JOURNAL_ENTRY_POST_BLOCKED',
      details: [
        {
          code: EJournalIssueCode.PeriodNotOpen,
          severity: EJournalIssueSeverity.Error,
          params: { period: '2027-01' },
        },
      ],
    });
    renderAmendForm(error);

    expect(await screen.findByText('Chưa lưu được bút toán')).toBeInTheDocument();
  });
});
