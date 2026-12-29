import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  journalEntryCopyFixture,
  journalEntryDetailFixture,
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
import { NewEntryForm } from './new-entry-form';

import type { ICreateJournalEntryInput, IJournalEntryDetail, IPartnerTerms } from '@finny/shared';

const makeDebtAccount = (code: string) =>
  makeAccount({
    id: `a-${code}`,
    code,
    name: `Công nợ ${code}`,
    tracksPartner: true,
    requiresDepartment: false,
    requiresExpenseItem: false,
  });
const PAYABLE = makeDebtAccount('331');
const RECEIVABLE = makeDebtAccount('1311');
const RENT = makeAccount({
  id: 'a-6427',
  code: '6427',
  name: 'Chi phí dịch vụ mua ngoài',
  requiresDepartment: false,
  requiresExpenseItem: false,
});

/** 30 days of credit of its own, 45 at the working company. */
const CREDITOR = { ...partnerFixture, payableCreditDays: 30 };
const CREDITOR_REF = { id: CREDITOR.id, code: CREDITOR.code, name: CREDITOR.name };
const TERMS: IPartnerTerms[] = [
  { partnerId: CREDITOR.id, receivableCreditDays: 15, payableCreditDays: 45 },
];
const FAILED_NOTE =
  'Chưa lấy được số ngày được nợ của đối tác. Hãy nhập hạn thanh toán hoặc bấm Thử lại';

/** The days of credit, held back until `wait` is over; the partners of each request, in order. */
const serveTerms = (wait: Promise<void> = Promise.resolve()) => {
  const asked: string[][] = [];
  server.use(
    http.post('*/journal-entries/partner-terms', async ({ request }) => {
      asked.push(((await request.json()) as { partnerIds: string[] }).partnerIds);
      await wait;
      return HttpResponse.json(TERMS);
    }),
  );
  return asked;
};

/** The chart and the partners, and what each save sent. */
const serve = () => {
  const sent: ICreateJournalEntryInput[] = [];
  const save = async ({ request }: { request: Request }) => {
    sent.push((await request.json()) as ICreateJournalEntryInput);
    return HttpResponse.json(savedJournalEntryFixture);
  };
  server.use(
    http.get('*/accounts', () => HttpResponse.json([PAYABLE, RECEIVABLE, RENT])),
    http.get('*/partners', () =>
      HttpResponse.json({ ...partnerPageFixture, items: [{ ...CREDITOR, searchMatches: [] }] }),
    ),
    http.post('*/journal-entries', save),
    http.put('*/journal-entries/:id', save),
  );
  return sent;
};

const signIn = () =>
  signInWith(
    [EPermissionAction.View, EPermissionAction.Create, EPermissionAction.Update].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
  );

const formStates = { loading: <p>loading form</p>, renderError: () => <p>failed</p> };

const renderNewEntry = async (searchParams = '') => {
  signIn();
  renderWithProviders(<NewEntryForm {...formStates} />, {
    locale: 'vi',
    route: '/ledger/entries/new',
    searchParams,
  });
  await screen.findByRole('textbox', { name: 'Số chứng từ' });
};

/** The draft of the fixture, its second line owed to the creditor since 12/01/2027. */
const makeDraft = (dueDate: string | null): IJournalEntryDetail => ({
  ...journalEntryDetailFixture,
  documentDate: '2027-01-12',
  lines: journalEntryDetailFixture.lines.map((line) =>
    line.lineNo === 2
      ? { ...line, account: PAYABLE, partner: CREDITOR_REF, fundSource: null, dueDate }
      : line,
  ),
});

const renderDraft = async (draft: IJournalEntryDetail) => {
  signIn();
  server.use(http.get('*/journal-entries/:id', () => HttpResponse.json(draft)));
  renderWithProviders(<EditEntryForm entryId={draft.id} {...formStates} />, {
    locale: 'vi',
    route: `/ledger/entries/${draft.id}/edit`,
  });
  await screen.findByRole('textbox', { name: 'Số chứng từ' });
};

const openCell = (name: string) =>
  userEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}:`) }));

const pick = async (box: HTMLElement, text: string) => {
  await userEvent.clear(box);
  await userEvent.type(box, text);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(text) }));
};

const pickCell = async (name: string, text: string) => {
  await openCell(name);
  await pick(screen.getByRole('combobox', { name }), text);
};

const typeDocumentDate = (day: string) =>
  retypeDay(screen.getByRole('textbox', { name: 'Ngày chứng từ' }), day);

const typeDueDate = async (day: string) => {
  await openCell('Hạn thanh toán dòng 1');
  await retypeDay(screen.getByRole('textbox', { name: 'Hạn thanh toán dòng 1' }), day);
  await userEvent.click(document.body);
};

/** Line 1 owes the creditor for a voucher of 12/01/2027. */
const oweCreditor = async () => {
  await typeDocumentDate('12/01/2027');
  await pickCell('Tài khoản dòng 1', '331');
  await pickCell('Đối tác dòng 1', CREDITOR.name);
};

const expectDueDate = (lineNo: number, day: string) =>
  screen.findByRole('button', { name: `Hạn thanh toán dòng ${lineNo}: ${day}` });

const pressSave = () => userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('"Hạn thanh toán" of a line (UC 4.2, field 16)', () => {
  it('is the document date plus the days of the working company, and follows what it is made of', async () => {
    const sent = serve();
    const asked = serveTerms();
    await renderNewEntry();
    await oweCreditor();
    expect(await expectDueDate(1, '26/02/2027')).toBeInTheDocument();

    await typeDocumentDate('20/01/2027');
    expect(await expectDueDate(1, '06/03/2027')).toBeInTheDocument();
    await pickCell('Tài khoản dòng 1', '1311');
    expect(await expectDueDate(1, '04/02/2027')).toBeInTheDocument();
    expect(asked).toEqual([[CREDITOR.id]]);
    await pressSave();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[0]).toMatchObject({ partnerId: CREDITOR.id, dueDate: '2027-02-04' });
  });

  it.each([
    ['typed', '30/04/2027'],
    ['emptied', ''],
  ])('stays as %s by hand when the document date changes', async (_case, day) => {
    serve();
    serveTerms();
    await renderNewEntry();
    await oweCreditor();
    await expectDueDate(1, '26/02/2027');

    await typeDueDate(day);
    await typeDocumentDate('20/01/2027');

    expect(
      screen.getByRole('button', { name: `Hạn thanh toán dòng 1: ${day}`.trim() }),
    ).toBeVisible();
  });

  it('is waited for before the entry is sent', async () => {
    const sent = serve();
    let release = (): void => undefined;
    serveTerms(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    await renderNewEntry();
    await oweCreditor();

    await pressSave();
    expect(screen.getByRole('button', { name: 'Lưu nháp' })).toBeDisabled();
    expect(sent).toHaveLength(0);
    release();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[0]).toMatchObject({ dueDate: '2027-02-26' });
  });

  it('stays blank when the days of credit cannot be read: a note asks again, a save goes on', async () => {
    const sent = serve();
    server.use(http.post('*/journal-entries/partner-terms', () => HttpResponse.error()));
    await renderNewEntry();
    await oweCreditor();

    expect(await screen.findByRole('alert')).toHaveTextContent(FAILED_NOTE);
    await pressSave();
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[0]).toMatchObject({ dueDate: null });

    serveTerms();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await expectDueDate(1, '26/02/2027')).toBeInTheDocument();
    expect(screen.queryByText(FAILED_NOTE)).not.toBeInTheDocument();
  });

  it('is filled in for the side of a pair', async () => {
    const sent = serve();
    serveTerms();
    await renderNewEntry();
    await typeDocumentDate('12/01/2027');
    await userEvent.click(screen.getByRole('radio', { name: 'Cặp Nợ Có' }));
    await pickCell('Tài khoản Nợ dòng 1', '6427');
    await pickCell('Tài khoản Có dòng 1', '331');
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));
    const credit = within(screen.getByRole('region', { name: 'Chi tiết bên Có' }));
    await pick(credit.getByRole('combobox', { name: 'Đối tác' }), CREDITOR.name);

    expect(await expectDueDate(1, '26/02/2027')).toBeInTheDocument();
    await pressSave();
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines).toMatchObject([{ dueDate: null }, { dueDate: '2027-02-26' }]);
  });
});

describe('"Hạn thanh toán" of a saved line', () => {
  it('stays as saved until the line changes: other days of credit are for later lines', async () => {
    serve();
    const asked = serveTerms();
    await renderDraft(makeDraft('2027-02-11'));

    expect(await expectDueDate(2, '11/02/2027')).toBeInTheDocument();
    expect(asked).toEqual([]);
  });

  it.each([
    ['is worked out again where the system had filled it in', '2027-02-26', '06/03/2027'],
    ['is kept where it had been typed', '2027-04-30', '30/04/2027'],
  ])('%s, once the document date changes', async (_case, saved, shown) => {
    const sent = serve();
    serveTerms();
    await renderDraft(makeDraft(saved));

    await typeDocumentDate('20/01/2027');

    expect(await expectDueDate(2, shown)).toBeInTheDocument();
    await pressSave();
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ dueDate: shown.split('/').reverse().join('-') });
  });

  it('is not copied: the copy takes the due date of its own date (quy-tac, "Nhân bản")', async () => {
    serve();
    serveTerms();
    const { copiedFromEntryId, lines } = journalEntryCopyFixture;
    const copy = {
      ...journalEntryCopyFixture,
      lines: lines.map((line) =>
        line.lineNo === 2
          ? { ...line, account: PAYABLE, partner: CREDITOR_REF, fundSource: null }
          : line,
      ),
    };
    server.use(http.get('*/journal-entries/:id/copy-template', () => HttpResponse.json(copy)));
    await renderNewEntry(`?copyFrom=${copiedFromEntryId}&copyKind=DUPLICATE`);

    expect(await expectDueDate(2, '29/03/2027')).toBeInTheDocument();
  });
});
