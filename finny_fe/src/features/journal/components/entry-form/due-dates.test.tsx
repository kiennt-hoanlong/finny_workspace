import {
  composePermissionCode,
  EAccountDueDateSource,
  EAuditModule,
  ECatalogStatusFilter,
  EJournalEntryInputMode,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EPermissionAction,
} from '@finny/shared';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { makeQueryClient } from '@/lib';
import {
  accountingLookupsFixture,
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

import { accountingLookupKeys } from '../../queries';
import { EditEntryForm } from './edit-entry-form';
import { toSavedEntryFormValues } from './entry-source';
import { JournalEntryForm } from './journal-entry-form';
import { NewEntryForm } from './new-entry-form';

import type {
  ICreateJournalEntryInput,
  IJournalEntryDetail,
  IJournalEntryInput,
  IPartnerTerms,
} from '@finny/shared';

const makeDebtAccount = (code: string, dueDateSource: EAccountDueDateSource) =>
  makeAccount({
    id: `a-${code}`,
    code,
    name: `Công nợ ${code}`,
    tracksPartner: true,
    requiresDepartment: false,
    requiresExpenseItem: false,
    dueDateSource,
  });
const PAYABLE = makeDebtAccount('331', EAccountDueDateSource.PaymentTermPayable);
const RECEIVABLE = makeDebtAccount('1311', EAccountDueDateSource.PaymentTermReceivable);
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
const OTHER = { ...partnerFixture, id: 'pt-9', code: 'NCC0009', name: 'Minh An Office Supply' };
const TERMS: IPartnerTerms[] = [
  {
    partnerId: CREDITOR.id,
    receivableCreditDays: 15,
    payableCreditDays: 45,
    defaultAccountId: null,
  },
  {
    partnerId: OTHER.id,
    receivableCreditDays: null,
    payableCreditDays: 10,
    defaultAccountId: null,
  },
];
const FAILED_NOTE =
  'Chưa lấy được số ngày được nợ của đối tác. Hãy nhập hạn thanh toán hoặc bấm Thử lại';
const UNREAD_ACCOUNTS =
  'Chưa đọc được danh mục tài khoản nên chưa tính được hạn thanh toán. Hãy bấm Thử lại';
const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

/** The days of credit, held back until `wait` is over; the partners of each request, in order. */
const serveTerms = (wait: Promise<void> = Promise.resolve()) => {
  const asked: string[][] = [];
  server.use(
    http.post('*/journal-entries/partner-terms', async ({ request }) => {
      const { partnerIds } = (await request.json()) as { partnerIds: string[] };
      asked.push(partnerIds);
      await wait;
      return HttpResponse.json(TERMS.filter(({ partnerId }) => partnerIds.includes(partnerId)));
    }),
  );
  return asked;
};

/** 331 takes no line any more: the chart of the pickers is without it. */
const lockPayable = () =>
  server.use(
    http.get('*/accounts', ({ request }) => {
      const { searchParams } = new URL(request.url);
      const isWhole = searchParams.get('status') === ECatalogStatusFilter.All;
      return HttpResponse.json(isWhole ? [PAYABLE, RENT] : [RENT]);
    }),
  );

const refuseTerms = () =>
  server.use(http.post('*/journal-entries/partner-terms', () => HttpResponse.error()));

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
      HttpResponse.json({
        ...partnerPageFixture,
        items: [CREDITOR, OTHER].map((partner) => ({ ...partner, searchMatches: [] })),
      }),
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
  const view = renderWithProviders(<NewEntryForm {...formStates} />, {
    locale: 'vi',
    route: '/ledger/entries/new',
    searchParams,
  });
  await screen.findByRole('textbox', { name: 'Số chứng từ' });
  return view;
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

/** Some cells of a saved line come with the chart of accounts. */
const openCell = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${name}:`) }));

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

const typeDueDate = async (lineNo: number, day: string) => {
  const name = `Hạn thanh toán dòng ${lineNo}`;
  await openCell(name);
  await retypeDay(screen.getByRole('textbox', { name }), day);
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
  afterEach(() => {
    focusManager.setFocused(undefined);
  });

  it('follows the days of credit changed meanwhile, once the user is back on the form', async () => {
    serve();
    serveTerms();
    const { queryClient } = await renderNewEntry();
    queryClient.setDefaultOptions(makeQueryClient().getDefaultOptions());
    await oweCreditor();
    expect(await expectDueDate(1, '26/02/2027')).toBeInTheDocument();

    server.use(
      http.post('*/journal-entries/partner-terms', () =>
        HttpResponse.json([
          { partnerId: CREDITOR.id, receivableCreditDays: 15, payableCreditDays: 60 },
        ]),
      ),
    );
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    expect(await expectDueDate(1, '13/03/2027')).toBeInTheDocument();
  });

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

    await typeDueDate(1, day);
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
    expect(screen.getByRole('button', { name: 'Đang lưu…' })).toBeDisabled();
    expect(sent).toHaveLength(0);
    release();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[0]).toMatchObject({ dueDate: '2027-02-26' });
  });

  it('stays blank when the days of credit cannot be read: a note asks again, a save goes on', async () => {
    const sent = serve();
    refuseTerms();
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

  it('stays filled in when the days of one more partner cannot be read', async () => {
    const sent = serve();
    serveTerms();
    await renderNewEntry();
    await oweCreditor();
    await expectDueDate(1, '26/02/2027');
    refuseTerms();

    await pickCell('Tài khoản dòng 2', '331');
    await pickCell('Đối tác dòng 2', OTHER.name);

    expect(await screen.findByRole('alert')).toHaveTextContent(FAILED_NOTE);
    expect(await expectDueDate(1, '26/02/2027')).toBeInTheDocument();
    await pressSave();
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines).toMatchObject([{ dueDate: '2027-02-26' }, { dueDate: null }]);
  });

  it('says nothing of a later reading that fails: the days are known', async () => {
    serve();
    serveTerms();
    const { queryClient } = await renderNewEntry();
    await oweCreditor();
    await expectDueDate(1, '26/02/2027');

    refuseTerms();
    await queryClient.refetchQueries({ queryKey: accountingLookupKeys.partnerTerms() });

    const read = queryClient.getQueryState(accountingLookupKeys.partnerTermsOf([CREDITOR.id]));
    expect(read?.status).toBe('error');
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
  const UNSURE =
    'Dòng 2: chưa lấy được số ngày được nợ của đối tác để tính lại hạn thanh toán. Hãy nhập hạn thanh toán hoặc bấm Thử lại';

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

  describe('given another partner while no days of credit can be read', () => {
    const saveForAnotherPartner = async () => {
      const sent = serve();
      refuseTerms();
      await renderDraft(makeDraft('2027-02-26'));
      await pickCell('Đối tác dòng 2', OTHER.name);
      await pressSave();
      expect(await screen.findByText(UNSURE)).toBeInTheDocument();
      expect(
        screen.getByText('Sửa các ô và dòng được đánh dấu đỏ rồi lưu lại.'),
      ).toBeInTheDocument();
      expect(sent).toHaveLength(0);
      return sent;
    };

    it('is not sent, as it may be of the partner before, until it is typed', async () => {
      const sent = await saveForAnotherPartner();

      await typeDueDate(2, '22/01/2027');
      expect(screen.queryByText(UNSURE)).not.toBeInTheDocument();
      await pressSave();

      await waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0]?.lines[1]).toMatchObject({ partnerId: OTHER.id, dueDate: '2027-01-22' });
    });

    it('is worked out again as soon as they are read', async () => {
      await saveForAnotherPartner();

      serveTerms();
      await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

      expect(await expectDueDate(2, '22/01/2027')).toBeInTheDocument();
      expect(screen.queryByText(UNSURE)).not.toBeInTheDocument();
      expect(screen.queryByText('Chưa lưu được bút toán')).not.toBeInTheDocument();
    });
  });

  it('is not sent for another partner either once the one before is deleted', async () => {
    const sent = serve();
    server.use(
      http.post('*/journal-entries/partner-terms', () =>
        HttpResponse.json(TERMS.filter(({ partnerId }) => partnerId !== CREDITOR.id)),
      ),
    );
    await renderDraft(makeDraft('2027-02-26'));
    await pickCell('Đối tác dòng 2', OTHER.name);
    await pressSave();

    expect(
      await screen.findByText(
        'Dòng 2: đối tác trước đó đã bị xóa nên không tính lại được hạn thanh toán. Hãy nhập hạn thanh toán',
      ),
    ).toBeInTheDocument();
    expect(sent).toHaveLength(0);

    await typeDueDate(2, '22/01/2027');
    await pressSave();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ partnerId: OTHER.id, dueDate: '2027-01-22' });
  });

  it('is worked out again on an account no line may take any more', async () => {
    const sent = serve();
    serveTerms();
    lockPayable();
    await renderDraft(makeDraft('2027-02-26'));

    await typeDocumentDate('20/01/2027');

    // Only shown: the draft has to choose another account.
    expect(await screen.findByText('06/03/2027')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Hạn thanh toán dòng 2:/ })).toBeNull();
    await pressSave();
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ dueDate: '2027-03-06' });
  });

  it('is not sent for another date while the accounts cannot be read, but once they are', async () => {
    const sent = serve();
    serveTerms();
    server.use(http.get('*/accounts', () => HttpResponse.error()));
    await renderDraft(makeDraft('2027-02-26'));
    await typeDocumentDate('20/01/2027');
    expect(await screen.findByText(UNREAD_ACCOUNTS)).toBeInTheDocument();

    await pressSave();
    expect(await screen.findByText(`Dòng 2: ${lowerFirst(UNREAD_ACCOUNTS)}`)).toBeInTheDocument();
    expect(sent).toHaveLength(0);

    server.use(http.get('*/accounts', () => HttpResponse.json([PAYABLE, RENT])));
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('06/03/2027')).toBeInTheDocument();
    expect(screen.queryByText(/chưa đọc được danh mục tài khoản/i)).not.toBeInTheDocument();
  });
});

describe('"Hạn thanh toán" of a line in the books', () => {
  /** "Sửa" on the posted entry, its line of 331 due on a day that was typed. */
  const amend = (inputMode: EJournalEntryInputMode) => {
    serve();
    serveTerms();
    lockPayable();
    const draft = makeDraft('2027-02-08');
    const entry = {
      ...draft,
      status: EJournalEntryStatus.Posted,
      inputMode,
      lines: draft.lines.map((line) => ({ ...line, pairNo: 1 })),
    };
    const onSave = vi.fn<(input: IJournalEntryInput) => void>();
    renderWithProviders(
      <JournalEntryForm<'amend'>
        amendedEntryId={entry.id}
        defaultValues={toSavedEntryFormValues(entry)}
        isSaving={false}
        lookups={accountingLookupsFixture}
        onSave={onSave}
        renderActions={() => <button type="submit">Lưu</button>}
        saveError={null}
        submitIntent="amend"
      />,
      { locale: 'vi', route: `/ledger/entries/${entry.id}/amend` },
    );
    return onSave;
  };

  it.each([
    [EJournalEntryInputMode.Line, 2],
    [EJournalEntryInputMode.Pair, 1],
  ])('is corrected where its account takes no line any more: %s', async (inputMode, rowNo) => {
    const onSave = amend(inputMode);
    await screen.findByRole('textbox', { name: 'Số chứng từ' });
    expect(await expectDueDate(rowNo, '08/02/2027')).toBeInTheDocument();

    await typeDocumentDate('10/02/2027');
    await typeDueDate(rowNo, '15/02/2027');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0]?.[0].lines[1]).toMatchObject({ dueDate: '2027-02-15' });
  });
});

describe('a save while the accounts are not read', () => {
  /** The chart is asked for, and answers only once let go of; what each save sent. */
  const holdAccounts = () => {
    let letGo = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      letGo = resolve;
    });
    server.use(
      http.get('*/accounts', async () => {
        await held;
        return HttpResponse.json([PAYABLE, RENT]);
      }),
    );
    return () => letGo();
  };

  it('does not wait for them where no line has a due date to work out', async () => {
    const sent = serve();
    const letGo = holdAccounts();
    await renderDraft(makeDraft('2027-02-26'));

    await pressSave();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ dueDate: '2027-02-26' });
    letGo();
  });

  it('says that they are what the due date waits for while they are read again', async () => {
    serve();
    serveTerms();
    server.use(http.get('*/accounts', () => HttpResponse.error()));
    await renderDraft(makeDraft('2027-02-26'));
    await typeDocumentDate('20/01/2027');
    await pressSave();
    const unread = `Dòng 2: ${lowerFirst(UNREAD_ACCOUNTS)}`;
    expect(await screen.findByText(unread)).toBeInTheDocument();

    const letGo = holdAccounts();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    // The note goes while they are asked for: nothing of a partner takes the place of the reason.
    await waitFor(() => expect(screen.queryByText(UNREAD_ACCOUNTS)).not.toBeInTheDocument());
    expect(screen.getByText(unread)).toBeInTheDocument();
    expect(screen.queryByText(/đối tác trước đó đã bị xóa/)).not.toBeInTheDocument();
    letGo();

    expect(await screen.findByText('06/03/2027')).toBeInTheDocument();
    expect(screen.queryByText(unread)).not.toBeInTheDocument();
  });

  describe('offline', () => {
    afterEach(() => {
      onlineManager.setOnline(true);
    });

    it('stops at once, and is not sent by itself once the network is back (NFR 7)', async () => {
      serve();
      serveTerms();
      server.use(http.get('*/accounts', () => HttpResponse.error()));
      const draft = makeDraft('2027-02-26');
      const onSave = vi.fn();
      onlineManager.setOnline(false);
      // The form alone: what its page reads before it does not come offline.
      renderWithProviders(
        <JournalEntryForm<'save'>
          defaultValues={toSavedEntryFormValues(draft)}
          isSaving={false}
          lookups={accountingLookupsFixture}
          onSave={onSave}
          saveError={null}
          submitIntent="save"
          renderActions={({ isBusy }) => (
            <button disabled={isBusy} type="submit">
              Lưu nháp
            </button>
          )}
        />,
        { locale: 'vi', route: `/ledger/entries/${draft.id}/edit` },
      );
      await screen.findByRole('textbox', { name: 'Số chứng từ' });
      await typeDocumentDate('20/01/2027');

      await pressSave();
      expect(await screen.findByText(`Dòng 2: ${lowerFirst(UNREAD_ACCOUNTS)}`)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Lưu nháp' })).toBeEnabled();

      server.use(http.get('*/accounts', () => HttpResponse.json([PAYABLE, RENT])));
      act(() => onlineManager.setOnline(true));
      await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
      expect(await screen.findByText('06/03/2027')).toBeInTheDocument();
      expect(onSave).not.toHaveBeenCalled();
    });
  });
});

describe('"Hạn thanh toán" of a copied line', () => {
  /** A copy dated 12/02/2027, its second line owed to the creditor. */
  const renderCopy = async () => {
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
  };

  it('is that of its own date, not of the entry copied (quy-tac, "Nhân bản")', async () => {
    serve();
    serveTerms();
    await renderCopy();

    expect(await expectDueDate(2, '29/03/2027')).toBeInTheDocument();
  });

  it('is waited for when the copy is saved before the accounts are read', async () => {
    const sent = serve();
    serveTerms();
    let release = (): void => undefined;
    const wait = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get('*/accounts', async () => {
        await wait;
        return HttpResponse.json([PAYABLE, RENT]);
      }),
    );
    await renderCopy();

    await pressSave();
    expect(screen.getByRole('button', { name: 'Đang lưu…' })).toBeDisabled();
    expect(sent).toHaveLength(0);
    release();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ dueDate: '2027-03-29' });
  });

  it('is not left blank by a save the accounts cannot be read for', async () => {
    const sent = serve();
    serveTerms();
    server.use(http.get('*/accounts', () => HttpResponse.error()));
    await renderCopy();

    await pressSave();
    expect(await screen.findByText(`Dòng 2: ${lowerFirst(UNREAD_ACCOUNTS)}`)).toBeInTheDocument();
    expect(sent).toHaveLength(0);

    server.use(http.get('*/accounts', () => HttpResponse.json([PAYABLE, RENT])));
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('29/03/2027')).toBeInTheDocument();
    await pressSave();
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ dueDate: '2027-03-29' });
  });
});

describe('"Hạn thanh toán" of a draft made of a catch-up file (UC 4.17)', () => {
  it.each([
    ['empty, as it is worked out when the entry is posted', null, ''],
    ['as the file has it', '2027-02-11', '11/02/2027'],
  ])('stays %s, whatever the document date becomes', async (_case, saved, shown) => {
    const sent = serve();
    const asked = serveTerms();
    await renderDraft({
      ...makeDraft(saved),
      origin: EJournalEntryOrigin.EntryImport,
      entryImport: { lines: [], marks: [], issues: [], openCount: 0 },
    });

    await typeDocumentDate('20/01/2027');

    expect(
      await screen.findByRole('button', { name: `Hạn thanh toán dòng 2: ${shown}`.trim() }),
    ).toBeVisible();
    await pressSave();
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ partnerId: CREDITOR.id, dueDate: saved });
    expect(asked).toEqual([]);
  });
});
