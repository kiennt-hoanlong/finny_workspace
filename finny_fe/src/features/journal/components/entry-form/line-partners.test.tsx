import {
  composePermissionCode,
  EAccountDueDateSource,
  EAuditModule,
  EPartnerDuplicateSignal,
  EPartnerStatus,
  EPermissionAction,
  EPostingSuggestionKind,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  answerAliases,
  answerPartners,
  answerPartnerUpdates,
  fin03Cells,
  findToast,
  makeAccount,
  partnerFixture,
  partnerPageFixture,
  renderWithProviders,
  retypeDay,
  savedJournalEntryFixture,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { NewEntryForm } from './new-entry-form';

import type { IAccountView, ICreateJournalEntryInput, ISavedPartner } from '@finny/shared';

const makeDebtAccount = (code: string, dueDateSource: IAccountView['dueDateSource']) =>
  makeAccount({
    id: `a-${code}`,
    code,
    name: `Công nợ ${code}`,
    tracksPartner: true,
    requiresDepartment: false,
    requiresExpenseItem: false,
    dueDateSource,
  });
const RECEIVABLE = makeDebtAccount('131', EAccountDueDateSource.PaymentTermReceivable);
const PAYABLE = makeDebtAccount('331', EAccountDueDateSource.PaymentTermPayable);

/** The name typed into the box "Đối tác": the directory has no such partner. */
const TYPED_NAME = 'Cty Minh An';
const ADDED: ISavedPartner = {
  ...partnerFixture,
  id: 'pt-132',
  code: 'DT00132',
  name: TYPED_NAME,
  createdMergeSuggestions: [],
};
/** What the backend sent `POST /partners`: the new partner is a supplier, or a customer. */
const SUPPLIER = { name: TYPED_NAME, isCustomer: false, isSupplier: true };
const CUSTOMER = { name: TYPED_NAME, isCustomer: true, isSupplier: false };

/** The chart, the directory with what a search finds in it, and what each save sent. */
const serve = () => {
  const sent: ICreateJournalEntryInput[] = [];
  server.use(
    http.get('*/accounts', () => HttpResponse.json([RECEIVABLE, PAYABLE])),
    http.get('*/partners', ({ request }) => {
      const q = new URL(request.url).searchParams.get('q')?.toLowerCase() ?? '';
      const items = partnerPageFixture.items.filter(({ code, name }) =>
        `${code} ${name}`.toLowerCase().includes(q),
      );
      return HttpResponse.json({ ...partnerPageFixture, items });
    }),
    http.post('*/journal-entries/partner-terms', () =>
      HttpResponse.json([{ partnerId: ADDED.id, receivableCreditDays: 30, payableCreditDays: 45 }]),
    ),
    http.post('*/journal-entries', async ({ request }) => {
      sent.push((await request.json()) as ICreateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture, { status: 201 });
    }),
  );
  return sent;
};

/** Opens a new entry for a user who may write entries, and `actions` in the directory. */
const renderForm = async (...actions: EPermissionAction[]) => {
  signInWith([
    ...[EPermissionAction.View, EPermissionAction.Create].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
    ...fin03Cells(...actions),
  ]);
  const sent = serve();
  renderWithProviders(
    <main>
      <NewEntryForm loading={<p>loading form</p>} renderError={() => <p>failed</p>} />
    </main>,
    { locale: 'vi', route: '/ledger/entries/new' },
  );
  await screen.findByRole('textbox', { name: 'Số chứng từ' });
  return sent;
};

const openCell = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${name}:`) }));

const pick = async (box: HTMLElement, text: string) => {
  await userEvent.type(box, text);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(`^${text}`) }));
};

const pickCell = async (name: string, text: string) => {
  await openCell(name);
  await pick(screen.getByRole('combobox', { name }), text);
};

const typeDocumentDate = () =>
  retypeDay(screen.getByRole('textbox', { name: 'Ngày chứng từ' }), '12/01/2027');

const typeCredit = async (lineNo: number, amount: string) => {
  const name = `Số tiền Có dòng ${lineNo}`;
  await openCell(name);
  await userEvent.type(screen.getByRole('textbox', { name }), amount);
  await userEvent.tab();
};

/** Types a name the directory lacks over what the box holds, and takes "+ Thêm đối tác" (Enter). */
const askToAdd = async (box: HTMLElement) => {
  await userEvent.tripleClick(box);
  await userEvent.keyboard(TYPED_NAME);
  await screen.findByRole('option', { name: /^\+ Thêm đối tác "Cty Minh An"/ });
  await userEvent.keyboard('{Enter}');
  return screen.findByRole('dialog', { name: 'Thêm đối tác' });
};

/** Types what "Thêm đối tác" still needs; Enter presses "Thêm". */
const add = async (dialog: HTMLElement) => {
  await userEvent.type(within(dialog).getByLabelText('Mã số thuế'), '0101234567{Enter}');
  await findToast('Đã thêm đối tác DT00132');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
};

const press = async (name: string, inside: HTMLElement) =>
  userEvent.click(within(inside).getByRole('button', { name }));

/** What had the focus as each dialog opened: a browser gives it back once the dialog closes. */
const noteOpeners = () => {
  const openers: (string | null | undefined)[] = [];
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function show(
    this: HTMLDialogElement,
  ) {
    openers.push(document.activeElement?.getAttribute('aria-label'));
    this.setAttribute('open', '');
  });
  return openers;
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  stubModalDialogs();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('"+ Thêm đối tác" of a line (FIN-03 UC 4.4)', () => {
  it('puts the partner added on the line, and leaves what is typed on the entry', async () => {
    const requests = answerPartners([], ADDED);
    const sent = await renderForm(EPermissionAction.Create);
    await typeDocumentDate();
    await pickCell('Tài khoản dòng 2', '331');
    await typeCredit(2, '33000000');

    await openCell('Đối tác dòng 2');
    const dialog = await askToAdd(screen.getByRole('combobox', { name: 'Đối tác dòng 2' }));
    expect(within(dialog).getByLabelText('Tên đối tác')).toHaveValue(TYPED_NAME);
    expect(dialog).toHaveAccessibleDescription(
      'Dòng đang chọn ghi tài khoản 331 nên tư cách chọn sẵn Nhà cung cấp. Dữ liệu trên bút toán giữ nguyên.',
    );
    await add(dialog);

    expect(requests.bodies).toEqual([expect.objectContaining(SUPPLIER)]);
    expect(screen.getByRole('button', { name: 'Đối tác dòng 2: DT00132' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Số tiền Có dòng 2: 33.000.000' }),
    ).toBeInTheDocument();
    // The new partner brings its due date, as one of the list does (UC 4.2, field 16).
    expect(
      await screen.findByRole('button', { name: 'Hạn thanh toán dòng 2: 26/02/2027' }),
    ).toBeInTheDocument();
    // "Thêm" is of the dialog alone: the entry was not saved with it.
    expect(sent).toEqual([]);

    await pickCell('Tài khoản dòng 1', '131');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ accountId: PAYABLE.id, partnerId: ADDED.id });
  });

  it('is not offered for the partner just added while the directory is asked again', async () => {
    answerPartners([], ADDED);
    await renderForm(EPermissionAction.Create);
    await pickCell('Tài khoản dòng 1', '331');
    await openCell('Đối tác dòng 1');
    await add(await askToAdd(screen.getByRole('combobox', { name: 'Đối tác dòng 1' })));
    const { promise: answered, resolve: answer } = Promise.withResolvers<undefined>();
    const searches: (string | null)[] = [];
    server.use(
      http.get('*/partners', async ({ request }) => {
        searches.push(new URL(request.url).searchParams.get('q'));
        await answered;
        return HttpResponse.json({
          ...partnerPageFixture,
          items: [{ ...ADDED, searchMatches: [] }],
        });
      }),
    );

    await pickCell('Tài khoản dòng 2', '331');
    await openCell('Đối tác dòng 2');
    await userEvent.type(screen.getByRole('combobox', { name: 'Đối tác dòng 2' }), TYPED_NAME);
    await waitFor(() => expect(searches).toContain(TYPED_NAME));
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    answer(undefined);
    await userEvent.click(await screen.findByRole('option', { name: /^DT00132/ }));

    expect(screen.getByRole('button', { name: 'Đối tác dòng 2: DT00132' })).toBeInTheDocument();
  });

  it('gives the focus back to the cell once the dialog closes, the line as it was', async () => {
    const openers = noteOpeners();
    await renderForm(EPermissionAction.Create);
    await pickCell('Tài khoản dòng 1', '331');
    await pickCell('Đối tác dòng 1', 'NCC0001');

    await openCell('Đối tác dòng 1');
    const box = screen.getByRole('combobox', { name: 'Đối tác dòng 1' });
    await press('Hủy', await askToAdd(box));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(openers).toEqual(['Đối tác dòng 1: NCC0001']);
    expect(screen.getByRole('button', { name: 'Đối tác dòng 1: NCC0001' })).toBeInTheDocument();
  });

  it('is in the detail of a line in a foreign currency', async () => {
    const requests = answerPartners([], ADDED);
    await renderForm(EPermissionAction.Create);
    await userEvent.click(screen.getByRole('combobox', { name: 'Loại tiền' }));
    await userEvent.click(await screen.findByRole('option', { name: /USD/ }));
    await typeDocumentDate();
    await pickCell('Tài khoản dòng 1', '131');
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));
    const detail = within(screen.getByRole('region', { name: 'Chi tiết dòng 1' }));

    await add(await askToAdd(detail.getByRole('combobox', { name: 'Đối tác' })));

    expect(requests.bodies).toEqual([expect.objectContaining(CUSTOMER)]);
    expect(detail.getByRole('combobox', { name: 'Đối tác' })).toHaveValue('DT00132 · Cty Minh An');
    expect(
      await screen.findByRole('button', { name: 'Hạn thanh toán dòng 1: 11/02/2027' }),
    ).toBeInTheDocument();
  });

  it('is in the detail of each side of a pair, and fills in that side alone', async () => {
    const requests = answerPartners([], ADDED);
    await renderForm(EPermissionAction.Create);
    await userEvent.click(screen.getByRole('radio', { name: 'Cặp Nợ Có' }));
    await typeDocumentDate();
    await pickCell('Tài khoản Nợ dòng 1', '331');
    await pickCell('Tài khoản Có dòng 1', '131');
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));
    const getBox = (side: string) =>
      within(screen.getByRole('region', { name: side })).getByRole('combobox', { name: 'Đối tác' });

    await add(await askToAdd(getBox('Chi tiết bên Có')));

    expect(requests.bodies).toEqual([expect.objectContaining(CUSTOMER)]);
    expect(getBox('Chi tiết bên Có')).toHaveValue('DT00132 · Cty Minh An');
    expect(getBox('Chi tiết bên Nợ')).toHaveValue('');
    const credit = within(screen.getByRole('region', { name: 'Chi tiết bên Có' }));
    await waitFor(() =>
      expect(credit.getByRole('textbox', { name: 'Hạn thanh toán' })).toHaveValue('11/02/2027'),
    );
    // The row holds that of the other side.
    expect(screen.getByRole('button', { name: 'Hạn thanh toán dòng 1:' })).toBeInTheDocument();
  });

  it('is not offered to a user who may not add partners: the list says nothing matches', async () => {
    await renderForm(EPermissionAction.Update);
    await pickCell('Tài khoản dòng 1', '331');
    await openCell('Đối tác dòng 1');

    await userEvent.type(screen.getByRole('combobox', { name: 'Đối tác dòng 1' }), TYPED_NAME);

    expect(
      await screen.findByText('Không tìm thấy đối tác phù hợp. Hãy thử từ khóa khác'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });
});

describe('the role a partner of the list lacks (FIN-03 UC 4.4, 4c)', () => {
  const QUESTION = 'Thêm tư cách Nhà cung cấp cho KH0001?';

  it('is asked about once the partner is on the line, which keeps it on "Bỏ qua"', async () => {
    const openers = noteOpeners();
    const updates = answerPartnerUpdates();
    await renderForm(EPermissionAction.Update);
    await pickCell('Tài khoản dòng 1', '331');

    await pickCell('Đối tác dòng 1', 'KH0001');
    const question = await screen.findByRole('dialog', { name: QUESTION });
    expect(screen.getByRole('button', { name: 'Đối tác dòng 1: KH0001' })).toBeInTheDocument();
    await press('Bỏ qua', question);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đối tác dòng 1: KH0001' })).toBeInTheDocument();
    expect(updates).toEqual([]);
    expect(openers).toEqual(['Đối tác dòng 1: KH0001']);
  });

  it('is given to the partner on "Thêm"', async () => {
    const updates = answerPartnerUpdates({
      partner: { code: 'KH0001', isCustomer: true, isSupplier: true },
    });
    await renderForm(EPermissionAction.Update);
    await userEvent.click(screen.getByRole('radio', { name: 'Cặp Nợ Có' }));
    await pickCell('Tài khoản Có dòng 1', '331');
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));
    const side = within(screen.getByRole('region', { name: 'Chi tiết bên Có' }));

    await pick(side.getByRole('combobox', { name: 'Đối tác' }), 'KH0001');
    await press('Thêm', await screen.findByRole('dialog', { name: QUESTION }));

    await findToast('Đã thêm tư cách Nhà cung cấp cho KH0001');
    expect(updates).toEqual([{ isSupplier: true }]);
    expect(side.getByRole('combobox', { name: 'Đối tác' })).toHaveValue(
      'KH0001 · Binh Minh Trading',
    );
  });

  it('is asked about too when the account comes after the partner, once', async () => {
    const updates = answerPartnerUpdates();
    await renderForm(EPermissionAction.Update);
    await pickCell('Đối tác dòng 1', 'KH0001');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await pickCell('Tài khoản dòng 1', '331');
    await press('Bỏ qua', await screen.findByRole('dialog', { name: QUESTION }));
    expect(screen.getByRole('button', { name: 'Đối tác dòng 1: KH0001' })).toBeInTheDocument();
    await openCell('Tài khoản dòng 1');
    await userEvent.clear(screen.getByRole('combobox', { name: 'Tài khoản dòng 1' }));
    await pick(screen.getByRole('combobox', { name: 'Tài khoản dòng 1' }), '131');
    await openCell('Tài khoản dòng 1');
    await userEvent.clear(screen.getByRole('combobox', { name: 'Tài khoản dòng 1' }));
    await pick(screen.getByRole('combobox', { name: 'Tài khoản dòng 1' }), '331');

    expect(screen.getByRole('button', { name: 'Tài khoản dòng 1: 331' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(updates).toEqual([]);
  });

  it('is asked about too for one used in "Thêm đối tác" before its line has an account', async () => {
    const taxCode = '0101234567';
    const known = { code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An', taxCode };
    answerPartners([
      {
        partner: {
          ...known,
          id: 'pt-125',
          address: null,
          status: EPartnerStatus.Active,
          isInternal: false,
        },
        signals: [EPartnerDuplicateSignal.SimilarName],
        matchedMerged: null,
      },
    ]);
    answerAliases({ partner: { ...known, isCustomer: true, isSupplier: false } });
    await renderForm(EPermissionAction.Create, EPermissionAction.Update);
    await openCell('Đối tác dòng 1');
    const dialog = await askToAdd(screen.getByRole('combobox', { name: 'Đối tác dòng 1' }));
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Là khách hàng' }));
    await userEvent.type(within(dialog).getByLabelText('Mã số thuế'), `${taxCode}{Enter}`);
    await press('Dùng đối tác này', await screen.findByRole('dialog', { name: /Có phải là/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Đối tác dòng 1: DT00125' })).toBeInTheDocument();

    await pickCell('Tài khoản dòng 1', '331');

    expect(
      await screen.findByRole('dialog', { name: 'Thêm tư cách Nhà cung cấp cho DT00125?' }),
    ).toBeInTheDocument();
  });

  it('is asked about on the side of a pair whose account comes after the partner', async () => {
    await renderForm(EPermissionAction.Update);
    await userEvent.click(screen.getByRole('radio', { name: 'Cặp Nợ Có' }));
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));
    const side = within(screen.getByRole('region', { name: 'Chi tiết bên Có' }));
    await pick(side.getByRole('combobox', { name: 'Đối tác' }), 'KH0001');

    await pickCell('Tài khoản Có dòng 1', '331');

    expect(await screen.findByRole('dialog', { name: QUESTION })).toBeInTheDocument();
  });

  it('is asked about when a suggestion brings the account of the partner', async () => {
    await renderForm(EPermissionAction.Update);
    const toRef = ({ id, code, name }: IAccountView) => ({ id, code, name });
    server.use(
      http.get('*/journal-entries/posting-suggestions', () =>
        HttpResponse.json({
          suggestions: [
            {
              kind: EPostingSuggestionKind.History,
              debitAccount: toRef(PAYABLE),
              creditAccount: toRef(PAYABLE),
              useCount: 1,
              lastUsedAt: '2026-12-10T03:00:00.000Z',
            },
          ],
          lastExpenseItem: null,
        }),
      ),
    );
    await pickCell('Đối tác dòng 1', 'KH0001');

    await userEvent.click(
      await screen.findByRole('button', { name: 'Dùng gợi ý 1: Lịch sử ghi sổ' }),
    );

    expect(await screen.findByRole('dialog', { name: QUESTION })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đối tác dòng 1: KH0001' })).toBeInTheDocument();
  });

  it('is nothing to ask about when the partner has it, or the line takes any role', async () => {
    await renderForm(EPermissionAction.Update);
    await pickCell('Tài khoản dòng 1', '331');
    await pickCell('Đối tác dòng 1', 'NCC0001');
    await pickCell('Tài khoản dòng 2', '131');
    await pickCell('Đối tác dòng 2', 'KH0001');

    expect(screen.getByRole('button', { name: 'Đối tác dòng 2: KH0001' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
