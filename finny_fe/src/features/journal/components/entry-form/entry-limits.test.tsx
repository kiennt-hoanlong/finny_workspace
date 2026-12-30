import {
  EExchangeRateType,
  EJournalEntryInputMode,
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
  renderWithProviders,
  server,
} from '@/test-utils';

import { toSavedEntryFormValues } from './entry-source';
import { JournalEntryForm } from './journal-entry-form';

import type { IJournalEntry, IJournalEntryInput } from '@finny/shared';

const DIGITS_16 = '1234567890123456';
const TEXT_300 = 'a'.repeat(300);
const TEXT_255 = 'a'.repeat(255);

const sayCut = (box: string) => `${box} tối đa 255 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại`;
const sayTooLong = (box: string) => `${box} tối đa 255 ký tự. Hãy rút gọn`;
const sayAmountTooLong = (box: string) =>
  `${box} là số nguyên đồng, tối đa 15 chữ số. Hãy nhập lại`;

const pairEntry: IJournalEntry = {
  ...journalEntryFixture,
  inputMode: EJournalEntryInputMode.Pair,
  lines: journalEntryFixture.lines.map((line) => ({ ...line, pairNo: 1 })),
};

const { id, code, name } = foreignCashAccountFixture;
/** Dollars paid out on line 2. */
const dollarEntry: IJournalEntry = {
  ...journalEntryFixture,
  currencyCode: 'USD',
  lines: journalEntryFixture.lines.map((line) =>
    line.credit > 0
      ? {
          ...line,
          account: { id, code, name },
          foreignAmount: '1000.00',
          rateType: EExchangeRateType.Actual,
          fundSource: null,
        }
      : line,
  ),
};

const renderEntry = (entry: IJournalEntry, saveError: unknown = null) => {
  const onSave = vi.fn<(input: IJournalEntryInput, intent: 'save') => void>();
  server.use(http.get('*/accounts', () => HttpResponse.json([foreignCashAccountFixture])));
  renderWithProviders(
    <JournalEntryForm<'save'>
      defaultValues={toSavedEntryFormValues(entry)}
      isSaving={false}
      lookups={accountingLookupsFixture}
      onSave={onSave}
      saveError={saveError}
      submitIntent="save"
      renderActions={({ save }) => (
        <button onClick={save('save')} type="button">
          Lưu
        </button>
      )}
    />,
    { locale: 'vi', route: '/ledger/entries/je-1/edit' },
  );
  return onSave;
};

const findCell = (cell: string) => screen.findByRole('button', { name: new RegExp(`^${cell}:`) });

/** The editor of a cell, its text selected: what comes next replaces it. */
const openCell = async (cell: string) => {
  await userEvent.click(await findCell(cell));
  return screen.getByRole('textbox', { name: cell });
};

const pasteInCell = async (cell: string, text: string) => {
  await openCell(cell);
  await userEvent.paste(text);
  await userEvent.tab();
};

const pasteOver = async (box: HTMLElement, text: string) => {
  await userEvent.clear(box);
  await userEvent.click(box);
  await userEvent.paste(text);
};

const save = () => userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

const savedOnce = async (onSave: ReturnType<typeof renderEntry>) => {
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  return onSave.mock.calls[0]?.[0];
};

describe('the digits an amount of an entry takes (BA-Q-090, TASK-1366 S1)', () => {
  it.each([
    ['Số tiền Nợ dòng 1', 'an entry line by line', journalEntryFixture],
    ['Số tiền Có dòng 2', 'an entry line by line', journalEntryFixture],
    ['Số tiền dòng 1', 'an entry in pairs', pairEntry],
    ['Số tiền Nợ dòng 1', 'an entry in dollars', dollarEntry],
    ['Số tiền Có dòng 2', 'an entry in dollars', dollarEntry],
  ])('has no 16th digit as it is typed: "%s" of %s', async (cell, _kind, entry) => {
    renderEntry(entry);
    const amount = await openCell(cell);

    await userEvent.keyboard(DIGITS_16);

    expect(amount).toHaveValue('123456789012345');
  });

  it.each([
    ['Số tiền Nợ', 1, 'debit'],
    ['Số tiền Có', 2, 'credit'],
  ] as const)(
    '"%s" pasted with 16 is not saved until it is typed again',
    async (box, lineNo, side) => {
      const sentence = `Dòng ${lineNo}: ${sayAmountTooLong(box)}`;
      const onSave = renderEntry(journalEntryFixture);
      await pasteInCell(`${box} dòng ${lineNo}`, DIGITS_16);
      await save();

      expect(await screen.findByText(sentence)).toBeInTheDocument();
      const cell = await findCell(`${box} dòng ${lineNo}`);
      expect(cell).toHaveTextContent('1.234.567.890.123.456');
      expect(cell.closest('tr')?.className).toMatch(/invalid/);
      expect(onSave).not.toHaveBeenCalled();

      await pasteInCell(`${box} dòng ${lineNo}`, '999.999.999.999.999');
      expect(screen.queryByText(sentence)).not.toBeInTheDocument();
      await save();
      const sent = await savedOnce(onSave);
      expect(sent?.lines[lineNo - 1]).toMatchObject({ [side]: 999_999_999_999_999 });
    },
  );

  it('is said of a paste no number holds too, which takes the place of the amount', async () => {
    const onSave = renderEntry(journalEntryFixture);
    await pasteInCell('Số tiền Nợ dòng 1', '123.456.789'.repeat(40));
    await save();

    expect(
      await screen.findByText(`Dòng 1: ${sayAmountTooLong('Số tiền Nợ')}`),
    ).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('is said of the one amount of a pair', async () => {
    const onSave = renderEntry(pairEntry);
    await pasteInCell('Số tiền dòng 1', DIGITS_16);
    await save();

    expect(await screen.findByText(`Dòng 1: ${sayAmountTooLong('Số tiền')}`)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('adds up pairs past what a number holds, to the dong', async () => {
    const lines = Array.from({ length: 11 }, (_, index) =>
      pairEntry.lines.map((line) => ({
        ...line,
        id: `${line.id}-${index}`,
        pairNo: index + 1,
        debit: line.debit > 0 ? 999_999_999_999_999 : 0,
        credit: line.credit > 0 ? 999_999_999_999_999 : 0,
      })),
    ).flat();
    renderEntry({ ...pairEntry, lines });

    expect(await screen.findByText(/^Tổng Nợ 10\.999\.999\.999\.999\.989/)).toBeInTheDocument();
  });

  it('is counted before the decimals of a foreign amount, sent to its last digit', async () => {
    const onSave = renderEntry(dollarEntry);
    await pasteInCell('Số nguyên tệ dòng 2', `${DIGITS_16},78`);
    await save();

    const sentence = 'Dòng 2: Số tiền nguyên tệ tối đa 15 chữ số phần nguyên. Hãy nhập lại';
    expect(await screen.findByText(sentence)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await openCell('Số nguyên tệ dòng 2');
    await userEvent.keyboard('9999999999999999,99');
    await userEvent.tab();
    expect(await findCell('Số nguyên tệ dòng 2')).toHaveTextContent('999.999.999.999.999,99');
    await save();
    const sent = await savedOnce(onSave);
    expect(sent?.lines[1]?.foreignAmount).toBe('999999999999999.99');
  });
});

describe('an amount of an entry copied from a workbook or a statement', () => {
  it.each(['45.500.000,00', '45500000.00', '45,500,000.00'])(
    'is 45.5 million dong when %s is pasted, not a hundred times as much',
    async (text) => {
      const onSave = renderEntry(journalEntryFixture);
      await pasteInCell('Số tiền Nợ dòng 1', text);

      expect(await findCell('Số tiền Nợ dòng 1')).toHaveTextContent('45.500.000');
      await save();
      expect((await savedOnce(onSave))?.lines[0]).toMatchObject({ debit: 45_500_000 });
    },
  );

  it.each(['1234.56', '1,234.56'])('is 1.234,56 dollars when %s is pasted', async (text) => {
    const onSave = renderEntry(dollarEntry);
    await pasteInCell('Số nguyên tệ dòng 2', text);

    expect(await findCell('Số nguyên tệ dòng 2')).toHaveTextContent('1.234,56');
    await save();
    expect((await savedOnce(onSave))?.lines[1]?.foreignAmount).toBe('1234.56');
  });
});

describe('the length of the descriptions of an entry (BA-Q-089, TASK-1366 S3)', () => {
  it('cuts a longer paste into "Diễn giải", and says so under the box', async () => {
    const onSave = renderEntry(journalEntryFixture);
    const box = await screen.findByRole('textbox', { name: 'Diễn giải' });

    await pasteOver(box, TEXT_300);

    expect(await screen.findByText(sayCut('Diễn giải'))).toBeInTheDocument();
    expect(box).toHaveValue(TEXT_255);
    await save();
    expect((await savedOnce(onSave))?.description).toBe(TEXT_255);
  });

  it('does the same for "Diễn giải dòng" in the detail of a row', async () => {
    renderEntry(journalEntryFixture);
    await userEvent.click(await screen.findByRole('button', { name: 'Chi tiết dòng 1' }));
    const box = screen.getByRole('textbox', { name: 'Diễn giải dòng' });

    await pasteOver(box, TEXT_300);

    expect(await screen.findByText(sayCut('Diễn giải dòng'))).toBeInTheDocument();
    expect(box).toHaveValue(TEXT_255);
  });

  it('does the same in the cell of a pair', async () => {
    renderEntry(pairEntry);

    await pasteInCell('Diễn giải dòng 1', TEXT_300);

    expect(await screen.findByText(sayCut('Diễn giải dòng'))).toBeInTheDocument();
    expect(await findCell('Diễn giải dòng 1')).toHaveTextContent(TEXT_255);
  });

  it('has an entry saved with longer ones shortened before it is saved again', async () => {
    const [firstLine, ...otherLines] = journalEntryFixture.lines;
    if (!firstLine) throw new Error('the fixture has two lines');
    const onSave = renderEntry({
      ...journalEntryFixture,
      description: TEXT_300,
      lines: [{ ...firstLine, description: TEXT_300 }, ...otherLines],
    });
    await screen.findByRole('textbox', { name: 'Diễn giải' });
    await save();

    const refusal = await screen.findByText(sayTooLong('Diễn giải'));
    const box = screen.getByRole('textbox', { name: 'Diễn giải' });
    expect(box).toHaveAccessibleDescription(refusal.textContent ?? '');
    expect(screen.getByText(`Dòng 1: ${sayTooLong('Diễn giải dòng')}`)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await pasteOver(box, 'Thuê văn phòng');
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));
    await pasteOver(screen.getByRole('textbox', { name: 'Diễn giải dòng' }), 'Tháng 1');
    expect(screen.queryByText(/Hãy rút gọn/)).not.toBeInTheDocument();
    await save();
    expect(await savedOnce(onSave)).toMatchObject({
      description: 'Thuê văn phòng',
      lines: [{ description: 'Tháng 1' }, { description: null }],
    });
  });

  it('says so of the text of a pair, which has no box to say it under', async () => {
    const lines = pairEntry.lines.map((line) => ({ ...line, description: TEXT_300 }));
    const onSave = renderEntry({ ...pairEntry, lines });
    await findCell('Diễn giải dòng 1');
    await save();

    expect(await screen.findByText(`Dòng 1: ${sayTooLong('Diễn giải dòng')}`)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('says so in the detail of a line as it opens, before the entry is saved', async () => {
    const lines = journalEntryFixture.lines.map((line) => ({ ...line, description: TEXT_300 }));
    renderEntry({ ...journalEntryFixture, lines });
    await userEvent.click(await screen.findByRole('button', { name: 'Chi tiết dòng 1' }));

    const box = screen.getByRole('textbox', { name: 'Diễn giải dòng' });
    expect(box).toBeInvalid();
    expect(box).toHaveAccessibleDescription(sayTooLong('Diễn giải dòng'));
  });

  it('says one thing of a box over its limit that was pasted into and then refused', async () => {
    renderEntry({ ...journalEntryFixture, description: TEXT_300 });
    const box = await screen.findByRole('textbox', { name: 'Diễn giải' });
    await userEvent.click(box);
    await userEvent.paste('thêm chữ');
    expect(await screen.findByText(sayCut('Diễn giải'))).toBeInTheDocument();

    await save();

    expect(await screen.findByText(sayTooLong('Diễn giải'))).toBeInTheDocument();
    expect(screen.queryByText(sayCut('Diễn giải'))).not.toBeInTheDocument();
  });

  it('counts a letter outside the basic plane as one, as the server does', async () => {
    const description = `${'a'.repeat(253)}😀😀`;
    const [firstLine, ...otherLines] = journalEntryFixture.lines;
    if (!firstLine) throw new Error('the fixture has two lines');
    const onSave = renderEntry({
      ...journalEntryFixture,
      description,
      lines: [{ ...firstLine, description }, ...otherLines],
    });
    await screen.findByRole('textbox', { name: 'Diễn giải' });
    await save();

    expect(await savedOnce(onSave)).toMatchObject({ description, lines: [{ description }, {}] });
  });

  it('says once what the server found too long on both lines of a pair', async () => {
    const issue = {
      severity: EJournalIssueSeverity.Error,
      field: 'description',
      params: { maxLength: 255 },
    };
    const refused = new ApiError(422, 'Refused', {
      code: 'JOURNAL_ENTRY_INVALID',
      details: [
        { ...issue, code: EJournalIssueCode.EntryTextTooLong },
        { ...issue, code: EJournalIssueCode.LineTextTooLong, lineNo: 1, pairNo: 1 },
        { ...issue, code: EJournalIssueCode.LineTextTooLong, lineNo: 2, pairNo: 1 },
      ],
    });
    renderEntry(pairEntry, refused);

    expect(await screen.findByText(sayTooLong('Diễn giải'))).toBeInTheDocument();
    expect(screen.getAllByText(`Dòng 1: ${sayTooLong('Diễn giải dòng')}`)).toHaveLength(1);
  });
});
