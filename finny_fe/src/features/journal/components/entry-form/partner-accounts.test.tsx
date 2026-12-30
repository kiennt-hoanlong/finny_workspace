import {
  composePermissionCode,
  EAccountDueDateSource,
  EAccountType,
  EAuditModule,
  EPermissionAction,
  EPostingSuggestionKind,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  answerPartners,
  fin03Cells,
  findToast,
  journalEntryCopyFixture,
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

import type { IAccountView, ICreateJournalEntryInput, IPartnerTerms } from '@finny/shared';

const makeDebtAccount = (code: string, type: EAccountType, tracksPartner = true) =>
  makeAccount({
    id: `a-${code}`,
    code,
    name: `Công nợ ${code}`,
    type,
    tracksPartner,
    tracksForeignCurrency: true,
    requiresDepartment: false,
    requiresExpenseItem: false,
    dueDateSource:
      type === EAccountType.Asset
        ? EAccountDueDateSource.PaymentTermReceivable
        : EAccountDueDateSource.PaymentTermPayable,
  });
const RECEIVABLE = makeDebtAccount('131', EAccountType.Asset);
const PAYABLE = makeDebtAccount('331', EAccountType.Liability);
const UNTRACKED = makeDebtAccount('3318', EAccountType.Liability, false);
const RENT = makeAccount({ id: 'a-6427', code: '6427', requiresDepartment: false });

const SUPPLIER = partnerFixture.id;
const CUSTOMER = 'pt-2';
const ADDED = { ...partnerFixture, id: 'pt-132', code: 'DT00132', createdMergeSuggestions: [] };

/** The account each partner brings, as the server picks it; `wait`: for its answer. */
const serveTerms = (
  accountOf: Record<string, string | null>,
  wait: Promise<unknown> = Promise.resolve(),
) =>
  server.use(
    http.post('*/journal-entries/partner-terms', async ({ request }) => {
      const { partnerIds } = (await request.json()) as { partnerIds: string[] };
      await wait;
      return HttpResponse.json(
        partnerIds.map((partnerId): IPartnerTerms => ({
          partnerId,
          receivableCreditDays: 30,
          payableCreditDays: 45,
          defaultAccountId: accountOf[partnerId] ?? null,
        })),
      );
    }),
  );

const holdAnswer = () => {
  const { promise: answered, resolve } = Promise.withResolvers<undefined>();
  return { answered, answer: (): void => resolve(undefined) };
};

/** Opens a new entry, over the partners and the chart, and notes what each save sends. */
const renderForm = async (searchParams = '', chart: Promise<unknown> = Promise.resolve()) => {
  signInWith([
    ...[EPermissionAction.View, EPermissionAction.Create].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
    ...fin03Cells(EPermissionAction.Create),
  ]);
  const sent: ICreateJournalEntryInput[] = [];
  server.use(
    http.get('*/accounts', async () => {
      await chart;
      return HttpResponse.json([RECEIVABLE, PAYABLE, UNTRACKED, RENT]);
    }),
    http.get('*/partners', ({ request }) => {
      const q = new URL(request.url).searchParams.get('q')?.toLowerCase() ?? '';
      const items = partnerPageFixture.items.filter(({ code }) => code.toLowerCase().includes(q));
      return HttpResponse.json({ ...partnerPageFixture, items });
    }),
    http.post('*/journal-entries', async ({ request }) => {
      sent.push((await request.json()) as ICreateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture, { status: 201 });
    }),
  );
  renderWithProviders(
    <main>
      <NewEntryForm loading={<p>loading form</p>} renderError={() => <p>failed</p>} />
    </main>,
    { locale: 'vi', route: '/ledger/entries/new', searchParams },
  );
  await screen.findByRole('textbox', { name: 'Số chứng từ' });
  return sent;
};

const pick = async (box: HTMLElement, code: string) => {
  await userEvent.type(box, code);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(`^${code}(?!\\d)`) }));
};

const pickCell = async (name: string, code: string) => {
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${name}:`) }));
  await pick(screen.getByRole('combobox', { name }), code);
};

const typeDocumentDate = () =>
  retypeDay(screen.getByRole('textbox', { name: 'Ngày chứng từ' }), '12/01/2027');

const findCell = (label: string) => screen.findByRole('button', { name: label });

const pressSave = () => userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

const openDetail = async (region: string) => {
  await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));
  return within(screen.getByRole('region', { name: region }));
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  stubModalDialogs();
});

describe('a partner put on a line without an account (UC 4.2 bước 5)', () => {
  it('brings the account its debts are kept on, then the due date of that account', async () => {
    serveTerms({ [SUPPLIER]: PAYABLE.id, [CUSTOMER]: RECEIVABLE.id });
    const sent = await renderForm();
    await typeDocumentDate();

    await pickCell('Đối tác dòng 1', 'KH0001');
    await pickCell('Đối tác dòng 2', 'NCC0001');

    expect(await findCell('Tài khoản dòng 1: 131')).toBeInTheDocument();
    expect(await findCell('Hạn thanh toán dòng 1: 11/02/2027')).toBeInTheDocument();
    expect(await findCell('Tài khoản dòng 2: 331')).toBeInTheDocument();
    expect(await findCell('Hạn thanh toán dòng 2: 26/02/2027')).toBeInTheDocument();
    await pressSave();
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines).toMatchObject([
      { accountId: RECEIVABLE.id, partnerId: CUSTOMER, dueDate: '2027-02-11' },
      { accountId: PAYABLE.id, partnerId: SUPPLIER, dueDate: '2027-02-26' },
    ]);
  });

  it.each([
    ['the partner brings none', null],
    ['its account takes no line any more', 'a-3311'],
    ['its account tracks no partner', UNTRACKED.id],
  ])('leaves the box blank where %s', async (_case, accountId) => {
    serveTerms({ [SUPPLIER]: accountId, [CUSTOMER]: RECEIVABLE.id });
    const sent = await renderForm();

    await pickCell('Đối tác dòng 1', 'NCC0001');
    await pickCell('Đối tác dòng 2', 'KH0001');

    expect(await findCell('Tài khoản dòng 2: 131')).toBeInTheDocument();
    expect(await findCell('Tài khoản dòng 1:')).toBeInTheDocument();
    expect(await findCell('Đối tác dòng 1: NCC0001')).toBeInTheDocument();
    await pressSave();
    expect(
      await screen.findByText('Dòng 1: chưa chọn Tài khoản. Hãy chọn Tài khoản'),
    ).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it.each(['the chart', 'the partner'])(
    'brings it when %s is answered first, both after the partner was chosen',
    async (first) => {
      const chart = holdAnswer();
      const terms = holdAnswer();
      serveTerms({ [SUPPLIER]: PAYABLE.id }, terms.answered);
      await renderForm('', chart.answered);
      await pickCell('Đối tác dòng 1', 'NCC0001');

      const [sooner, later] = first === 'the chart' ? [chart, terms] : [terms, chart];
      sooner.answer();
      expect(await findCell('Tài khoản dòng 1:')).toBeInTheDocument();
      later.answer();

      expect(await findCell('Tài khoản dòng 1: 331')).toBeInTheDocument();
    },
  );

  it('leaves it to the user when the account cannot be read', async () => {
    server.use(http.post('*/journal-entries/partner-terms', () => HttpResponse.error()));
    await renderForm();
    await pickCell('Đối tác dòng 1', 'NCC0001');

    await pickCell('Tài khoản dòng 1', '131');

    expect(await findCell('Tài khoản dòng 1: 131')).toBeInTheDocument();
    expect(await findCell('Đối tác dòng 1: NCC0001')).toBeInTheDocument();
  });

  it('keeps the account of a line that has one, also one chosen before the answer', async () => {
    const { answered, answer } = holdAnswer();
    serveTerms({ [SUPPLIER]: PAYABLE.id }, answered);
    await renderForm();
    await pickCell('Tài khoản dòng 1', '131');
    await pickCell('Đối tác dòng 1', 'NCC0001');
    await pickCell('Đối tác dòng 2', 'NCC0001');
    await pickCell('Tài khoản dòng 2', '131');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm dòng' }));
    await pickCell('Đối tác dòng 3', 'NCC0001');

    answer();

    expect(await findCell('Tài khoản dòng 3: 331')).toBeInTheDocument();
    expect(await findCell('Tài khoản dòng 1: 131')).toBeInTheDocument();
    expect(await findCell('Tài khoản dòng 2: 131')).toBeInTheDocument();
  });

  it('brings nothing once another partner took its place', async () => {
    const { answered, answer } = holdAnswer();
    serveTerms({ [SUPPLIER]: PAYABLE.id }, answered);
    await renderForm();
    await pickCell('Đối tác dòng 1', 'NCC0001');
    await userEvent.click(await findCell('Đối tác dòng 1: NCC0001'));
    const box = screen.getByRole('combobox', { name: 'Đối tác dòng 1' });
    await userEvent.clear(box);
    await pick(box, 'KH0001');
    await pickCell('Đối tác dòng 2', 'NCC0001');

    answer();

    expect(await findCell('Tài khoản dòng 2: 331')).toBeInTheDocument();
    expect(await findCell('Tài khoản dòng 1:')).toBeInTheDocument();
  });

  it('takes the mark of a save pressed before the answer off the line', async () => {
    const { answered, answer } = holdAnswer();
    serveTerms({ [SUPPLIER]: PAYABLE.id }, answered);
    await renderForm();
    await pickCell('Đối tác dòng 1', 'NCC0001');
    await pressSave();
    const refusal = 'Dòng 1: chưa chọn Tài khoản. Hãy chọn Tài khoản';
    expect(await screen.findByText(refusal)).toBeInTheDocument();

    answer();

    expect(await findCell('Tài khoản dòng 1: 331')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(refusal)).not.toBeInTheDocument());
  });

  it('may be one added from the box, whose roles nothing presets', async () => {
    const requests = answerPartners([], ADDED);
    serveTerms({ [ADDED.id]: PAYABLE.id });
    await renderForm();
    await userEvent.click(await findCell('Đối tác dòng 1:'));
    await userEvent.type(screen.getByRole('combobox', { name: 'Đối tác dòng 1' }), 'Cty Minh An');
    await screen.findByRole('option', { name: /^\+ Thêm đối tác/ });
    await userEvent.keyboard('{Enter}');
    const dialog = within(await screen.findByRole('dialog', { name: 'Thêm đối tác' }));
    await userEvent.click(dialog.getByRole('checkbox', { name: 'Là nhà cung cấp' }));
    await userEvent.type(dialog.getByLabelText('Mã số thuế'), '0101234567{Enter}');
    await findToast('Đã thêm đối tác DT00132');

    expect(await findCell('Tài khoản dòng 1: 331')).toBeInTheDocument();
    expect(await findCell('Đối tác dòng 1: DT00132')).toBeInTheDocument();
    expect(requests.bodies).toEqual([
      expect.objectContaining({ isCustomer: false, isSupplier: true }),
    ]);
  });

  it('is asked for in the detail of a side of a pair, and brings the account of that side', async () => {
    serveTerms({ [SUPPLIER]: PAYABLE.id });
    await renderForm();
    await userEvent.click(screen.getByRole('radio', { name: 'Cặp Nợ Có' }));
    const credit = await openDetail('Chi tiết bên Có');

    await pick(credit.getByRole('combobox', { name: 'Đối tác' }), 'NCC0001');

    expect(await findCell('Tài khoản Có dòng 1: 331')).toBeInTheDocument();
    expect(await findCell('Tài khoản Nợ dòng 1:')).toBeInTheDocument();
    expect(credit.getByRole('combobox', { name: 'Đối tác' })).toHaveValue(
      `NCC0001 · ${partnerFixture.name}`,
    );
  });

  it('brings a line in a foreign currency its foreign boxes too', async () => {
    serveTerms({ [SUPPLIER]: PAYABLE.id });
    await renderForm();
    await userEvent.click(screen.getByRole('combobox', { name: 'Loại tiền' }));
    await userEvent.click(await screen.findByRole('option', { name: /USD/ }));
    const detail = await openDetail('Chi tiết dòng 1');

    await pick(detail.getByRole('combobox', { name: 'Đối tác' }), 'NCC0001');

    expect(await findCell('Tài khoản dòng 1: 331')).toBeInTheDocument();
    expect(await findCell('Loại tỷ giá dòng 1: Thực tế')).toBeInTheDocument();
  });

  it('leaves a copied account out of use since to the user, who chooses it again', async () => {
    const [first, second] = journalEntryCopyFixture.lines;
    if (!first || !second) throw new Error('the copy of the fixture has two lines');
    server.use(
      http.get('*/journal-entries/:id/copy-template', () =>
        HttpResponse.json({
          ...journalEntryCopyFixture,
          lines: [
            { ...first, account: null, partner: null },
            { ...second, account: null, partner: null, fundSource: null },
          ],
          clearedFields: [{ lineNo: 1, field: 'accountId' }],
        }),
      ),
    );
    serveTerms({ [SUPPLIER]: PAYABLE.id });
    await renderForm(`?copyFrom=${journalEntryCopyFixture.copiedFromEntryId}&copyKind=DUPLICATE`);

    await pickCell('Đối tác dòng 1', 'NCC0001');
    await pickCell('Đối tác dòng 2', 'NCC0001');

    expect(await findCell('Tài khoản dòng 2: 331')).toBeInTheDocument();
    expect(await findCell('Tài khoản dòng 1: Đã ngừng dùng. Hãy chọn lại')).toBeInTheDocument();
  });
});

describe('a partner chosen before a suggestion is used (UC 4.3 bước 4)', () => {
  const toRef = ({ id, code, name }: IAccountView) => ({ id, code, name });

  /** The partner brings no account, but has a history: 6427 on "Nợ", 331 on "Có". */
  const renderSuggested = async (chart?: Promise<unknown>) => {
    serveTerms({ [SUPPLIER]: null });
    await renderForm('', chart);
    server.use(
      http.get('*/journal-entries/posting-suggestions', () =>
        HttpResponse.json({
          suggestions: [
            {
              kind: EPostingSuggestionKind.History,
              debitAccount: toRef(RENT),
              creditAccount: toRef(PAYABLE),
              useCount: 3,
              lastUsedAt: '2026-12-10T03:00:00.000Z',
            },
          ],
          lastExpenseItem: null,
        }),
      ),
    );
  };

  const useSuggestion = async () =>
    userEvent.click(await screen.findByRole('button', { name: 'Dùng gợi ý 1: Lịch sử ghi sổ' }));

  it('stays on its line, with the account that tracks partners', async () => {
    await renderSuggested();
    await pickCell('Đối tác dòng 1', 'NCC0001');

    await useSuggestion();

    expect(await findCell('Tài khoản dòng 1: 331')).toBeInTheDocument();
    expect(await findCell('Đối tác dòng 1: NCC0001')).toBeInTheDocument();
    expect(await findCell('Tài khoản dòng 2: 6427')).toBeInTheDocument();
  });

  it('goes with that account when the amount of its line was typed on the other side', async () => {
    await renderSuggested();
    await pickCell('Đối tác dòng 1', 'NCC0001');
    await userEvent.click(await findCell('Số tiền Nợ dòng 1:'));
    await userEvent.type(screen.getByRole('textbox', { name: 'Số tiền Nợ dòng 1' }), '30000000');
    await userEvent.tab();

    await useSuggestion();

    expect(await findCell('Tài khoản dòng 1: 6427')).toBeInTheDocument();
    expect(await findCell('Tài khoản dòng 2: 331')).toBeInTheDocument();
    expect(await findCell('Đối tác dòng 2: NCC0001')).toBeInTheDocument();
  });

  it('waits with the suggestion for the chart, which tells the account that tracks partners', async () => {
    const { answered, answer } = holdAnswer();
    await renderSuggested(answered);
    await pickCell('Đối tác dòng 1', 'NCC0001');
    const offered = screen.findByRole('button', { name: /^Dùng gợi ý/ }, { timeout: 300 });
    await expect(offered).rejects.toThrow();

    answer();
    await useSuggestion();

    expect(await findCell('Tài khoản dòng 1: 331')).toBeInTheDocument();
    expect(await findCell('Đối tác dòng 1: NCC0001')).toBeInTheDocument();
  });

  it('goes to the side of the pair that tracks partners', async () => {
    await renderSuggested();
    await userEvent.click(screen.getByRole('radio', { name: 'Cặp Nợ Có' }));
    const debit = await openDetail('Chi tiết bên Nợ');
    await pick(debit.getByRole('combobox', { name: 'Đối tác' }), 'NCC0001');

    await useSuggestion();

    expect(await findCell('Tài khoản Nợ dòng 1: 6427')).toBeInTheDocument();
    expect(await findCell('Tài khoản Có dòng 1: 331')).toBeInTheDocument();
    const credit = within(screen.getByRole('region', { name: 'Chi tiết bên Có' }));
    expect(credit.getByRole('combobox', { name: 'Đối tác' })).toHaveValue(
      `NCC0001 · ${partnerFixture.name}`,
    );
  });
});
