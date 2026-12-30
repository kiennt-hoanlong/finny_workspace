import {
  composePermissionCode,
  EAccountDueDateSource,
  EAuditModule,
  EExchangeRateType,
  EJournalEntryInputMode,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  dayInvalidText,
  expectDayRefused,
  foreignCashAccountFixture,
  journalEntryDetailFixture,
  journalEntryPreviewFixture,
  makeAccount,
  partnerFixture,
  partnerPageFixture,
  renderWithProviders,
  retypeDay,
  savedJournalEntryFixture,
  server,
  signInWith,
} from '@/test-utils';

import { EditEntryForm } from './edit-entry-form';

import type { IJournalEntryDetail, IUpdateJournalEntryInput } from '@finny/shared';

const POSTING = 'Ngày hạch toán';
const DOCUMENT = 'Ngày chứng từ';
const DUE = 'Hạn thanh toán';
const WRONG = '31/06/2027';

const PAYABLE = makeAccount({
  id: 'acc-331',
  code: '331',
  name: 'Phải trả người bán',
  tracksPartner: true,
  tracksForeignCurrency: true,
  requiresDepartment: false,
  requiresExpenseItem: false,
  dueDateSource: EAccountDueDateSource.PaymentTermPayable,
});
const ACCOUNTS = [
  makeAccount({ id: 'acc-6427', code: '6427', name: 'Chi phí', requiresDepartment: false }),
  PAYABLE,
  foreignCashAccountFixture,
];

/** A draft whose line 2 owes a partner, with its due date. */
const draft: IJournalEntryDetail = {
  ...journalEntryDetailFixture,
  lines: journalEntryDetailFixture.lines.map((line) =>
    line.lineNo === 2
      ? {
          ...line,
          account: { id: PAYABLE.id, code: PAYABLE.code, name: PAYABLE.name },
          fundSource: null,
          dueDate: '2027-02-28',
        }
      : line,
  ),
};

/** The same draft typed as one pair. */
const pairDraft: IJournalEntryDetail = {
  ...draft,
  inputMode: EJournalEntryInputMode.Pair,
  lines: draft.lines.map((line) => ({ ...line, pairNo: 1 })),
};

/** A partner with 30 days of credit: it brings a due date to a line of 331 that never had one. */
const serveCreditor = () => {
  const creditor = { ...partnerFixture, searchMatches: [] };
  const terms = { partnerId: creditor.id, receivableCreditDays: null, payableCreditDays: 30 };
  server.use(
    http.get('*/partners', () => HttpResponse.json({ ...partnerPageFixture, items: [creditor] })),
    http.post('*/journal-entries/partner-terms', () => HttpResponse.json([terms])),
  );
};

const pickCreditor = async (picker: HTMLElement) => {
  await userEvent.type(picker, 'An Phat');
  await userEvent.click(await screen.findByRole('option', { name: /An Phat/ }));
};

const pickCreditorOfLine2 = async () => {
  await userEvent.click(await screen.findByRole('button', { name: /^Đối tác dòng 2:/ }));
  await pickCreditor(screen.getByRole('combobox', { name: 'Đối tác dòng 2' }));
};

const renderDraft = async (entry: IJournalEntryDetail = draft) => {
  signInWith(
    [EPermissionAction.View, EPermissionAction.Update].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
  );
  const sent: IUpdateJournalEntryInput[] = [];
  /** Everything asked of the server while the form is filled: address and body. */
  const asked: string[] = [];
  server.use(
    http.get('*/accounts', () => HttpResponse.json(ACCOUNTS)),
    http.get('*/journal-entries/next-document-number', ({ request }) => {
      asked.push(request.url);
      return HttpResponse.json({ number: 'PKT-2027-00001' });
    }),
    http.get('*/journal-entries/book-rate', ({ request }) => {
      asked.push(request.url);
      return HttpResponse.json({ rate: '25000', foreignBalance: '1', balance: 1 });
    }),
    http.post('*/journal-entries/validate', async ({ request }) => {
      asked.push(await request.text());
      return HttpResponse.json(journalEntryPreviewFixture);
    }),
    http.get('*/journal-entries/:id', () => HttpResponse.json(entry)),
    http.put('*/journal-entries/:id', async ({ request }) => {
      sent.push((await request.json()) as IUpdateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture);
    }),
  );
  renderWithProviders(
    <EditEntryForm
      entryId={entry.id}
      loading={<p>loading form</p>}
      renderError={() => <p>failed</p>}
    />,
    { locale: 'vi', route: `/ledger/entries/${entry.id}/edit` },
  );
  await screen.findByRole('textbox', { name: POSTING });
  return { sent, asked };
};

const box = (name: string) => screen.getByRole('textbox', { name });
const save = async () => userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));
const lineSentence = (lineNo: number) => `Dòng ${lineNo}: ${dayInvalidText(DUE)}`;
const typeDueDateInCell = async (lineNo: number, text: string) => {
  const name = `${DUE} dòng ${lineNo}`;
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${name}:`) }));
  await retypeDay(box(name), text);
  // Out of the cell: past the calendar button of the box.
  await userEvent.click(document.body);
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('a journal entry with a day that does not exist (FIN-02 US-02, MSG-CHUNG-16)', () => {
  it.each([
    ['R52', POSTING],
    ['R53', DOCUMENT],
  ])('%s "%s" is refused under its box and nothing is saved', async (_id, label) => {
    const { sent } = await renderDraft();
    await retypeDay(box(label), WRONG);
    await save();

    await expectDayRefused(box(label), label, WRONG);
    expect(screen.queryByText(/Chưa nhập Ngày hạch toán/)).not.toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('H34 another real document date is saved', async () => {
    const { sent } = await renderDraft();
    await retypeDay(box(DOCUMENT), '10/01/2027');
    await save();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ documentDate: '2027-01-10', postingDate: '2027-01-12' });
  });

  it('R54 a due date typed in the table marks its row, the sentence under the table', async () => {
    const { sent } = await renderDraft();
    await typeDueDateInCell(2, WRONG);
    const cell = screen.getByRole('button', { name: `${DUE} dòng 2: ${WRONG}` });
    expect(cell).toHaveTextContent(WRONG);
    await save();

    expect(await screen.findByText(lineSentence(2))).toBeInTheDocument();
    expect(cell.closest('tr')?.className).toMatch(/invalid/);
    expect(sent).toEqual([]);

    await typeDueDateInCell(2, '30/06/2027');
    expect(screen.queryByText(lineSentence(2))).not.toBeInTheDocument();
    await save();
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ dueDate: '2027-06-30' });
  });

  it('R54 the same for the due date of a pair', async () => {
    const { sent } = await renderDraft(pairDraft);
    await typeDueDateInCell(1, WRONG);
    await save();

    expect(await screen.findByText(lineSentence(1))).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('R54 the same for the due date typed in the detail of a line', async () => {
    const { sent } = await renderDraft({
      ...pairDraft,
      // Both sides owe a partner: the row edits the debit one, the details the credit one.
      lines: pairDraft.lines.map((line) => ({
        ...line,
        account: { id: PAYABLE.id, code: PAYABLE.code, name: PAYABLE.name },
        dueDate: '2027-02-28',
      })),
    });
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));
    const credit = within(screen.getByRole('region', { name: 'Chi tiết bên Có' }));
    const dueDate = credit.getByRole('textbox', { name: DUE });
    await retypeDay(dueDate, WRONG);
    expect(dueDate).toHaveAttribute('aria-invalid', 'true');
    await save();

    expect(await screen.findByText(lineSentence(1))).toBeInTheDocument();
    expect(dueDate).toHaveValue(WRONG);
    expect(sent).toEqual([]);
  });

  it('E35 a partner chosen on a line keeps the due date typed', async () => {
    await renderDraft();
    serveCreditor();
    await typeDueDateInCell(2, WRONG);
    await pickCreditorOfLine2();

    expect(screen.getByRole('button', { name: `${DUE} dòng 2: ${WRONG}` })).toBeInTheDocument();
  });

  it('E35 a partner chosen on a line fills in one that was never there', async () => {
    await renderDraft({ ...draft, lines: draft.lines.map((line) => ({ ...line, dueDate: null })) });
    serveCreditor();
    await pickCreditorOfLine2();

    expect(
      await screen.findByRole('button', { name: `${DUE} dòng 2: 11/02/2027` }),
    ).toBeInTheDocument();
  });

  it('E35 the same for the partner of a pair', async () => {
    await renderDraft(pairDraft);
    serveCreditor();
    await typeDueDateInCell(1, WRONG);
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));
    const credit = within(screen.getByRole('region', { name: 'Chi tiết bên Có' }));
    await pickCreditor(credit.getByRole('combobox', { name: 'Đối tác' }));

    expect(screen.getByRole('button', { name: `${DUE} dòng 1: ${WRONG}` })).toBeInTheDocument();
  });

  it('one "Lưu nháp" tells every wrong day (mục 6 dòng 8)', async () => {
    const { sent } = await renderDraft();
    await retypeDay(box(POSTING), WRONG);
    await retypeDay(box(DOCUMENT), '31/0');
    await typeDueDateInCell(2, '15/13/2027');
    await save();

    await expectDayRefused(box(POSTING), POSTING, WRONG);
    await expectDayRefused(box(DOCUMENT), DOCUMENT, '31/0');
    expect(screen.getByText(lineSentence(2))).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('E35 asks the server nothing about a day that does not exist, nor fails on it', async () => {
    const { asked } = await renderDraft();
    await waitFor(() => expect(asked.some((text) => text.includes('"lines"'))).toBe(true));
    await typeDueDateInCell(2, WRONG);
    await retypeDay(box(DOCUMENT), WRONG);
    await retypeDay(box(POSTING), WRONG);
    // Longer than the wait of the preview after the last key.
    await new Promise((resolve) => {
      setTimeout(resolve, 700);
    });

    const days = asked.flatMap((text) => text.match(/\d{2}(\/|%2F)\d+/g) ?? []);
    expect(days).toEqual([]);
    expect(screen.queryByText(/Thuộc kỳ đang mở/)).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('E35 asks no "Ghi sổ" rate for a posting date that does not exist', async () => {
    const { id, code, name } = foreignCashAccountFixture;
    const paidInDollars = {
      account: { id, code, name },
      fundSource: { id: 'fs-vcb-usd', code: 'VCB02', name: 'Vietcombank USD' },
      foreignAmount: '100',
      rateType: EExchangeRateType.Book,
    };
    const { asked } = await renderDraft({
      ...draft,
      currencyCode: 'USD',
      lines: draft.lines.map((line) => (line.credit > 0 ? { ...line, ...paidInDollars } : line)),
    });
    const getRateDays = () =>
      asked
        .filter((url) => url.includes('book-rate'))
        .map((url) => new URL(url).searchParams.get('postingDate'));
    await waitFor(() => expect(getRateDays()).toEqual([draft.postingDate]));

    await retypeDay(box(POSTING), WRONG);
    expect(getRateDays()).toEqual([draft.postingDate]);
    await retypeDay(box(POSTING), '20/01/2027');
    await waitFor(() => expect(getRateDays()).toEqual([draft.postingDate, '2027-01-20']));
  });
});
