import { useState } from 'react';

import {
  EApiErrorCode,
  ECashFlowIndicatorSource,
  EDocumentNumberSource,
  EExchangeRateType,
  EJournalEntryKind,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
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

import type { IJournalEntry, IJournalEntryInput, IJournalIssue } from '@finny/shared';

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
      generalInfoExtra={<input aria-label="Lý do" />}
      isReversal={entry.kind === EJournalEntryKind.Reversal}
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

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('JournalEntryForm', () => {
  it('keeps the locked boxes, adds the box of the page and hands it the entry made', async () => {
    const onSave = renderAmendForm();

    const number = await screen.findByRole('textbox', { name: 'Số chứng từ' });
    expect(number).toHaveValue('PKT-2027-00007');
    expect(number).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Loại chứng từ' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Dùng số hệ thống' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Lý do' })).toBeInTheDocument();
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
    ['says so of a line the system fills', {}, 1],
    ['says nothing of a line an accountant split', { cashFlowLines: splitCashLines }, 0],
    // It keeps the indicator of the entry it turns around, whatever the accounts would give it.
    ['says nothing of a reversal', { kind: EJournalEntryKind.Reversal }, 0],
  ])('the indicator of a cash line: %s', async (_case, change, count) => {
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
    renderAmendForm(null, { ...posted, ...change });

    // The preview has answered: what it says of the cash lines is on screen too.
    expect(await screen.findByText('đối ứng 2')).toBeInTheDocument();
    expect(screen.queryAllByText(/hệ thống điền theo bảng nối/)).toHaveLength(count);
    // "Sửa chỉ tiêu" on the page of the entry changes it (UC 4.14).
    expect(screen.queryByRole('button', { name: /^Đổi chỉ tiêu/ })).not.toBeInTheDocument();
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

/** A page whose save is refused for one thing. */
const RefusedForm = ({ entry, issue }: { entry: IJournalEntry; issue: IJournalIssue }) => {
  const [saveError, setSaveError] = useState<ApiError | null>(null);
  const refuse = () =>
    setSaveError(
      new ApiError(422, 'Refused', { code: EApiErrorCode.JournalEntryInvalid, details: [issue] }),
    );
  return (
    <JournalEntryForm<'draft'>
      defaultValues={toSavedEntryFormValues(entry)}
      isSaving={false}
      lookups={accountingLookupsFixture}
      onSave={refuse}
      renderActions={() => <button type="submit">Lưu nháp</button>}
      saveError={saveError}
      submitIntent="draft"
    />
  );
};

const refuse = async (entry: IJournalEntry, issue: IJournalIssue) => {
  server.use(http.get('*/accounts', () => HttpResponse.json([])));
  renderWithProviders(<RefusedForm entry={entry} issue={issue} />, {
    locale: 'vi',
    route: '/ledger/entries/je-1/edit',
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Lưu nháp' }));
  expect(await screen.findByText('Chưa lưu được bút toán')).toBeInTheDocument();
};

describe('What a save was refused for', () => {
  const { Error: severity } = EJournalIssueSeverity;

  it('quotes the document number that was sent, and is over once another takes its place', async () => {
    const typed = {
      ...journalEntryFixture,
      documentNumber: 'PKT-2027-00007',
      documentNumberSource: EDocumentNumberSource.Manual,
    };
    await refuse(typed, {
      code: EJournalIssueCode.DocumentNumberDuplicate,
      severity,
      field: 'documentNumber',
      params: { cycleKey: '2027' },
    });
    const number = screen.getByRole('textbox', { name: 'Số chứng từ' });
    expect(number).toHaveAccessibleDescription(
      'Số chứng từ PKT-2027-00007 đã được dùng trong chu kỳ đánh số năm 2027. Hãy dùng số khác',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Dùng số hệ thống' }));

    expect(number).toHaveValue('PKT-2027-00001');
    expect(number).toBeValid();
    expect(screen.queryByText(/đã được dùng/)).not.toBeInTheDocument();
    expect(screen.queryByText('Chưa lưu được bút toán')).not.toBeInTheDocument();
  });

  it('follows its row while others are taken away, and goes with it', async () => {
    const [rent, bank] = journalEntryFixture.lines;
    if (!rent || !bank) throw new Error('the entry of the fixture has two lines');
    const lines = [rent, rent, bank, rent].map((line, index) => ({
      ...line,
      id: `jl-${index + 1}`,
      lineNo: index + 1,
    }));
    await refuse(
      { ...journalEntryFixture, lines },
      {
        code: EJournalIssueCode.LineFundSourceRequired,
        severity,
        lineNo: 3,
        field: 'fundSourceId',
      },
    );
    const sentence = 'tài khoản 1121 bắt buộc có nguồn tiền. Hãy chọn nguồn tiền';
    const listMarked = () =>
      within(screen.getByRole('table', { name: 'Các dòng Nợ Có' }))
        .getAllByRole('row')
        .filter(({ className }) => className.includes('invalid'))
        .map((row) => within(row).getAllByRole('cell')[0]?.textContent);
    expect(screen.getByText(`Dòng 3: ${sentence}`)).toBeInTheDocument();
    expect(listMarked()).toEqual(['3']);

    await userEvent.click(screen.getByRole('button', { name: 'Xóa dòng 1' }));
    expect(screen.getByText(`Dòng 2: ${sentence}`)).toBeInTheDocument();
    expect(listMarked()).toEqual(['2']);

    await userEvent.click(screen.getByRole('button', { name: 'Xóa dòng 2' }));
    expect(screen.queryByText(new RegExp(sentence))).not.toBeInTheDocument();
    expect(listMarked()).toEqual([]);
    expect(screen.queryByText('Chưa lưu được bút toán')).not.toBeInTheDocument();
  });
});
