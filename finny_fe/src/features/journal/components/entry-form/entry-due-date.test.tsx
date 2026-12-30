import {
  composePermissionCode,
  EAccountDueDateSource,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  journalEntryDetailFixture,
  makeAccount,
  partnerFixture,
  partnerPageFixture,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
  signInWith,
} from '@/test-utils';

import { EditEntryForm } from './edit-entry-form';
import { NewEntryForm } from './new-entry-form';

import type {
  ICreateJournalEntryInput,
  IPartnerListItem,
  IPartnerTerms,
  IUpdateJournalEntryInput,
} from '@finny/shared';

const { PaymentTermReceivable, PaymentTermPayable, PaymentTermManual } = EAccountDueDateSource;

const SONG_HONG: IPartnerListItem = {
  ...partnerFixture,
  id: 'pt-150',
  code: 'DT00150',
  name: 'Công ty Sông Hồng',
  searchMatches: [],
};

const MINH_AN: IPartnerListItem = {
  ...SONG_HONG,
  id: 'pt-151',
  code: 'DT00151',
  name: 'Công ty Minh An',
};

/** A customer who pays within 15 days, a supplier paid within 30. */
const TERMS: IPartnerTerms = {
  partnerId: SONG_HONG.id,
  receivableCreditDays: 15,
  payableCreditDays: 30,
  defaultAccountId: null,
};

const accountOf = (code: string, dueDateSource: EAccountDueDateSource | null) =>
  makeAccount({
    id: `acc-${code}`,
    code,
    name: `Tài khoản ${code}`,
    tracksPartner: true,
    requiresDepartment: false,
    requiresExpenseItem: false,
    dueDateSource,
  });

const ACCOUNTS = [
  accountOf('131', PaymentTermReceivable),
  accountOf('1388', PaymentTermManual),
  accountOf('331', PaymentTermPayable),
  accountOf('411', null),
];

const signIn = (action: EPermissionAction): void => {
  signInWith(
    [EPermissionAction.View, action].map((code) => composePermissionCode(EAuditModule.Fin13, code)),
  );
};

/** The form of a new entry whose document is of 12/01/2027, and what each save sent. */
const renderForm = async () => {
  signIn(EPermissionAction.Create);
  const sent: ICreateJournalEntryInput[] = [];
  server.use(
    http.get('*/accounts', () => HttpResponse.json(ACCOUNTS)),
    http.get('*/partners', () =>
      HttpResponse.json({ ...partnerPageFixture, items: [SONG_HONG, MINH_AN] }),
    ),
    http.post('*/journal-entries/partner-terms', () =>
      HttpResponse.json([TERMS, { ...TERMS, partnerId: MINH_AN.id }]),
    ),
    http.post('*/journal-entries', async ({ request }) => {
      sent.push((await request.json()) as ICreateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture, { status: 201 });
    }),
  );
  renderWithProviders(
    <NewEntryForm loading={<p>loading form</p>} renderError={() => <p>failed</p>} />,
    { locale: 'vi', route: '/ledger/entries/new' },
  );
  const documentDate = await screen.findByRole('textbox', { name: 'Ngày chứng từ' });
  await userEvent.clear(documentDate);
  await userEvent.type(documentDate, '12/01/2027');
  await userEvent.tab();
  return sent;
};

/** A draft with 1388 due on 30/06/2027 and 331 due later than its partner asks, reopened. */
const renderDraft = () => {
  signIn(EPermissionAction.Update);
  const saved = [
    { code: '1388', dueDate: '2027-06-30' },
    { code: '331', dueDate: '2027-02-28' },
  ];
  const draft = {
    ...journalEntryDetailFixture,
    lines: journalEntryDetailFixture.lines.map((line, index) => {
      const { code = '', dueDate = null } = saved[index] ?? {};
      return { ...line, account: { id: `acc-${code}`, code, name: `Tài khoản ${code}` }, dueDate };
    }),
  };
  const sent: IUpdateJournalEntryInput[] = [];
  server.use(
    http.get('*/accounts', () => HttpResponse.json(ACCOUNTS)),
    http.get('*/journal-entries/:id', () => HttpResponse.json(draft)),
    http.put('*/journal-entries/:id', async ({ request }) => {
      sent.push((await request.json()) as IUpdateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture);
    }),
  );
  renderWithProviders(
    <EditEntryForm
      entryId={draft.id}
      loading={<p>loading form</p>}
      renderError={() => <p>failed</p>}
    />,
    { locale: 'vi', route: `/ledger/entries/${draft.id}/edit` },
  );
  return sent;
};

const choose = async (box: HTMLElement, code: string) => {
  await userEvent.type(box, code);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(code) }));
};

const pickInCell = async (name: string, code: string) => {
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}:`) }));
  await choose(screen.getByRole('combobox', { name }), code);
};

const typeInCell = async (name: string, text: string) => {
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}:`) }));
  const box = screen.getByRole('textbox', { name });
  await userEvent.clear(box);
  await userEvent.type(box, text);
  await userEvent.tab();
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('"Hạn thanh toán" of a line (Bảng 4.2b trường 16)', () => {
  it.each([
    ['131', 'Hạn thanh toán dòng 1: 27/01/2027'],
    ['331', 'Hạn thanh toán dòng 1: 11/02/2027'],
    ['1388', 'Hạn thanh toán dòng 1:'],
  ])(
    'takes the days of credit of the partner where the account says so: %s',
    async (code, cell) => {
      await renderForm();

      await pickInCell('Tài khoản dòng 1', code);
      await pickInCell('Đối tác dòng 1', SONG_HONG.code);

      expect(await screen.findByRole('button', { name: cell })).toBeInTheDocument();
    },
  );

  it('has no box on 411, which tracks partners and has no source', async () => {
    await renderForm();

    await pickInCell('Tài khoản dòng 1', '411');

    expect(screen.getByRole('button', { name: /^Đối tác dòng 1:/ })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^Hạn thanh toán dòng 1:/ }),
    ).not.toBeInTheDocument();
  });

  it('may stay empty on 1388, and is sent as filled on 331', async () => {
    const sent = await renderForm();
    await pickInCell('Tài khoản dòng 1', '1388');
    await pickInCell('Đối tác dòng 1', SONG_HONG.code);
    await typeInCell('Số tiền Nợ dòng 1', '1000000');
    await pickInCell('Tài khoản dòng 2', '331');
    await pickInCell('Đối tác dòng 2', SONG_HONG.code);
    await typeInCell('Số tiền Có dòng 2', '1000000');

    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines).toMatchObject([
      { accountId: 'acc-1388', dueDate: null },
      { accountId: 'acc-331', dueDate: '2027-02-11' },
    ]);
  });

  it('is filled in an entry in a foreign currency too', async () => {
    await renderForm();
    await userEvent.click(screen.getByRole('combobox', { name: 'Loại tiền' }));
    await userEvent.click(screen.getByRole('option', { name: 'USD' }));
    await pickInCell('Tài khoản dòng 1', '331');
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));

    const detail = screen.getByRole('region', { name: 'Chi tiết dòng 1' });
    await choose(within(detail).getByRole('combobox', { name: 'Đối tác' }), SONG_HONG.code);

    expect(
      await screen.findByRole('button', { name: 'Hạn thanh toán dòng 1: 11/02/2027' }),
    ).toBeInTheDocument();
  });

  it('stays as typed over the one filled, when another partner is chosen', async () => {
    await renderForm();
    await pickInCell('Tài khoản dòng 1', '331');
    await pickInCell('Đối tác dòng 1', SONG_HONG.code);

    await typeInCell('Hạn thanh toán dòng 1', '28/02/2027');
    await pickInCell('Đối tác dòng 1', MINH_AN.code);

    expect(
      await screen.findByRole('button', { name: `Đối tác dòng 1: ${MINH_AN.code}` }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Hạn thanh toán dòng 1: 28/02/2027' }),
    ).toBeInTheDocument();
  });

  it('is what a draft was saved with once reopened, and is sent back as it was', async () => {
    const sent = renderDraft();
    expect(
      await screen.findByRole('button', { name: 'Hạn thanh toán dòng 1: 30/06/2027' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Hạn thanh toán dòng 2: 28/02/2027' }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines.map(({ dueDate }) => dueDate)).toEqual(['2027-06-30', '2027-02-28']);
  });

  it('is filled on the side of a pair whose partner is chosen', async () => {
    await renderForm();
    await userEvent.click(screen.getByRole('radio', { name: 'Cặp Nợ Có' }));
    await pickInCell('Tài khoản Có dòng 1', '331');
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));

    const credit = screen.getByRole('region', { name: 'Chi tiết bên Có' });
    await choose(within(credit).getByRole('combobox', { name: 'Đối tác' }), SONG_HONG.code);

    expect(
      await screen.findByRole('button', { name: 'Hạn thanh toán dòng 1: 11/02/2027' }),
    ).toBeInTheDocument();
  });
});
