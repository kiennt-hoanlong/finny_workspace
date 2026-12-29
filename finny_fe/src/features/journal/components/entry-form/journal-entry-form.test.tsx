import {
  ECashFlowIndicatorSource,
  EExchangeRateType,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
} from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { ApiError } from '@/lib';
import {
  accountingLookupsFixture,
  foreignCashAccountFixture,
  journalEntryFixture,
  journalEntryPreviewFixture,
  renderWithProviders,
  server,
} from '@/test-utils';

import { toSavedEntryFormValues } from './entry-source';
import { JournalEntryForm } from './journal-entry-form';

import type { IJournalEntry, IJournalEntryInput } from '@finny/shared';

/** A posted entry, as "Sửa bút toán" (UF-2) opens it. */
const posted = {
  ...journalEntryFixture,
  status: EJournalEntryStatus.Posted,
  documentNumber: 'PKT-2027-00007',
};

const { id, code, name } = foreignCashAccountFixture;

/** 100 USD paid out of VCB02 on its second line, at "Ghi sổ". */
const postedInDollars: IJournalEntry = {
  ...posted,
  currencyCode: 'USD',
  lines: posted.lines.map((line) =>
    line.credit > 0
      ? {
          ...line,
          account: { id, code, name },
          credit: 2_500_000,
          foreignAmount: '100.00',
          lineExchangeRate: '25000.000000',
          rateType: EExchangeRateType.Book,
          fundSource: { id: 'cs-vcb02', code: 'VCB02', name: 'Vietcombank USD' },
        }
      : line,
  ),
};

const renderAmendForm = (saveError: unknown = null, entry: IJournalEntry = posted) => {
  const onSave = vi.fn<(input: IJournalEntryInput, intent: 'amend') => void>();
  renderWithProviders(
    <JournalEntryForm<'amend'>
      amendedEntryId={entry.id}
      defaultValues={toSavedEntryFormValues(entry)}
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

  it('asks for the "Ghi sổ" rate without the lines of the entry being amended', async () => {
    const asked: string[] = [];
    server.use(
      http.get('*/accounts', () => HttpResponse.json([foreignCashAccountFixture])),
      http.get('*/journal-entries/book-rate', ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json({
          rate: '25400.000000',
          foreignBalance: '2000.00',
          balance: 50_800_000,
        });
      }),
    );
    renderAmendForm(null, postedInDollars);
    expect(
      await screen.findByText('Nguồn tiền Vietcombank USD còn 2.000,00 USD và 50.800.000 đ'),
    ).toBeInTheDocument();
    const postingDate = screen.getByRole('textbox', { name: 'Ngày hạch toán' });
    await userEvent.clear(postingDate);
    await userEvent.type(postingDate, '20/01/2027');

    await waitFor(() =>
      expect(asked).toEqual(
        [postedInDollars.postingDate, '2027-01-20'].map(
          (day) => `?fundSourceId=cs-vcb02&postingDate=${day}&excludeEntryId=${postedInDollars.id}`,
        ),
      ),
    );
  });

  // Split in two by an accountant (QT-79 d), both parts carry their choice.
  const splitCashLines = posted.cashFlowLines.flatMap((line) =>
    [1, 2].map((partNo) => ({
      ...line,
      id: `${line.id}-${partNo}`,
      partNo,
      amount: line.amount / 2,
      source: ECashFlowIndicatorSource.Accountant,
    })),
  );

  it.each([
    ['says so of a line the system fills', posted.cashFlowLines, 1],
    ['says nothing of a line an accountant split', splitCashLines, 0],
  ])('the indicator of a cash line: %s', async (_case, cashFlowLines, count) => {
    server.use(
      http.post('*/journal-entries/validate', () =>
        HttpResponse.json({
          ...journalEntryPreviewFixture,
          lines: journalEntryPreviewFixture.lines.map((line) => ({
            ...line,
            contraAccountText: `đối ứng ${line.lineNo}`,
          })),
        }),
      ),
    );
    renderAmendForm(null, { ...posted, cashFlowLines });

    // The preview has answered: what it says of the cash lines is on screen too.
    expect(await screen.findByText('đối ứng 2')).toBeInTheDocument();
    expect(screen.queryAllByText(/hệ thống điền theo bảng ánh xạ/)).toHaveLength(count);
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
