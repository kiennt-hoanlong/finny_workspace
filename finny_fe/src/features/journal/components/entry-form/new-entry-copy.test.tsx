import {
  composePermissionCode,
  EAuditModule,
  EExchangeRateType,
  EJournalEntryInputMode,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  foreignCashAccountFixture,
  journalEntryCopyFixture,
  makeAccount,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
  signInWith,
} from '@/test-utils';

import { NewEntryForm } from './new-entry-form';

import type { ICreateJournalEntryInput, IJournalEntryCopy } from '@finny/shared';

const ACCOUNTS = [
  makeAccount({ id: 'acc-6427', code: '6427', name: 'Chi phí', requiresDepartment: false }),
  makeAccount({
    id: 'acc-1121',
    code: '1121',
    name: 'Tiền gửi',
    requiresDepartment: false,
    requiresExpenseItem: false,
    requiresCashSource: true,
  }),
  foreignCashAccountFixture,
];
const [rentLine, bankLine] = journalEntryCopyFixture.lines;
if (!rentLine || !bankLine) throw new Error('the copy of the fixture has two lines');
const RENT_ITEM = { id: 'ei-rent', code: 'CP012', name: 'Thuê văn phòng' };
const STOPPED = 'Đã ngừng dùng. Hãy chọn lại';

const renderCopy = async (copy: Partial<IJournalEntryCopy> = {}) => {
  signInWith(
    [EPermissionAction.View, EPermissionAction.Create].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
  );
  const sent: ICreateJournalEntryInput[] = [];
  server.use(
    http.get('*/accounts', () => HttpResponse.json(ACCOUNTS)),
    http.get('*/journal-entries/:id/copy-template', () =>
      HttpResponse.json({ ...journalEntryCopyFixture, ...copy }),
    ),
    http.post('*/journal-entries', async ({ request }) => {
      sent.push((await request.json()) as ICreateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture, { status: 201 });
    }),
  );
  renderWithProviders(
    <NewEntryForm loading={<p>loading form</p>} renderError={() => <p>failed</p>} />,
    {
      locale: 'vi',
      route: '/ledger/entries/new',
      searchParams: `?copyFrom=${journalEntryCopyFixture.copiedFromEntryId}&copyKind=DUPLICATE`,
    },
  );
  await screen.findByRole('table', { name: 'Các dòng Nợ Có' });
  return sent;
};

/** The sentence at the top of the form, and the rows it lists. */
const getNotice = (title: string): HTMLElement => {
  const notice = screen.getByText(title).closest<HTMLElement>('[role="status"]');
  if (!notice) throw new Error(`no notice around "${title}"`);
  return notice;
};

const listRows = (title: string): (string | null)[] =>
  within(getNotice(title))
    .getAllByRole('listitem')
    .map(({ textContent }) => textContent);

const chooseInBox = async (box: HTMLElement, code: string) => {
  await userEvent.type(box, code);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(`^${code}(?!\\d)`) }));
};

const chooseInCell = async (name: string, code: string) => {
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${name}:`) }));
  await chooseInBox(screen.getByRole('combobox', { name }), code);
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('NewEntryForm filled from another entry', () => {
  it('opens with the lines of the copy, and saves it as a copy of that entry', async () => {
    const sent = await renderCopy({ clearedFields: [] });

    const table = screen.getByRole('table', { name: 'Các dòng Nợ Có' });
    expect(within(table).getByText('6427')).toBeInTheDocument();
    expect(within(table).getByText('1121')).toBeInTheDocument();
    expect(screen.getByText('Chênh lệch Nợ Có: 0')).toBeInTheDocument();
    expect(screen.queryByText(/đã ngừng dùng/i)).not.toBeInTheDocument();
    expect(sent).toHaveLength(0);

    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      copiedFromEntryId: journalEntryCopyFixture.copiedFromEntryId,
      copyKind: 'DUPLICATE',
      postingDate: '2027-02-12',
      lines: [
        { accountId: 'acc-6427', debit: 30_000_000, credit: 0 },
        { accountId: 'acc-1121', debit: 0, credit: 30_000_000, fundSourceId: 'fs-vcb' },
      ],
    });
  });

  it('says how many lines name something out of use, down to none as each is chosen again', async () => {
    const sent = await renderCopy({
      lines: [
        { ...rentLine, account: null, expenseItem: RENT_ITEM },
        { ...bankLine, fundSource: null },
      ],
      clearedFields: [
        { lineNo: 1, field: 'accountId' },
        { lineNo: 2, field: 'fundSourceId' },
      ],
    });

    const both = 'Có 2 dòng dùng tài khoản, nguồn tiền đã ngừng dùng. Hãy chọn lại';
    expect(await screen.findByText(both)).toBeInTheDocument();
    expect(listRows(both)).toEqual(['Tài khoản: dòng 1', 'Nguồn tiền: dòng 2']);
    const cell = screen.getByRole('button', { name: `Tài khoản dòng 1: ${STOPPED}` });
    expect(cell).toHaveAttribute('title', STOPPED);
    expect(cell).toHaveTextContent(/^$/);

    await chooseInCell('Tài khoản dòng 1', '6427');
    const one = 'Có 1 dòng dùng nguồn tiền đã ngừng dùng. Hãy chọn lại';
    expect(listRows(one)).toEqual(['Nguồn tiền: dòng 2']);
    // The item of the original stays with the account chosen in place of its own.
    expect(
      screen.getByRole('button', { name: 'Hạng mục chi phí dòng 1: Thuê văn phòng' }),
    ).toBeVisible();
    await chooseInCell('Nguồn tiền dòng 2', 'VCB01');
    expect(screen.queryByText(/đã ngừng dùng/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines).toMatchObject([
      { accountId: 'acc-6427', expenseItemId: 'ei-rent' },
      { accountId: 'acc-1121', fundSourceId: 'fs-vcb' },
    ]);
  });

  it('names the row of a box that is in the details of a pair, and marks the box in them', async () => {
    await renderCopy({
      inputMode: EJournalEntryInputMode.Pair,
      lines: [
        { ...rentLine, pairNo: 1 },
        { ...bankLine, pairNo: 1 },
      ],
    });

    const title = 'Có 1 dòng dùng hạng mục chi phí đã ngừng dùng. Hãy chọn lại';
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(listRows(title)).toEqual(['Hạng mục chi phí: dòng 1']);
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));
    const debit = screen.getByRole('region', { name: 'Chi tiết bên Nợ' });
    const box = within(debit).getByRole('combobox', { name: 'Hạng mục chi phí' });
    expect(box).toBeInvalid();
    expect(box).toHaveAccessibleDescription(STOPPED);
    expect(within(debit).getByText(STOPPED)).toBeInTheDocument();

    await chooseInBox(box, 'CP012');

    expect(box).toBeValid();
    expect(screen.queryByText(/đã ngừng dùng/i)).not.toBeInTheDocument();
  });

  it('asks for no account of a pair once "Dùng" of a suggestion has put one in', async () => {
    const sent = await renderCopy({
      inputMode: EJournalEntryInputMode.Pair,
      lines: [
        { ...rentLine, pairNo: 1, account: null, expenseItem: RENT_ITEM },
        { ...bankLine, pairNo: 1, account: null },
      ],
      clearedFields: [
        { lineNo: 1, field: 'accountId' },
        { lineNo: 2, field: 'accountId' },
      ],
    });
    expect(
      await screen.findByText('Có 1 dòng dùng tài khoản đã ngừng dùng. Hãy chọn lại'),
    ).toBeInTheDocument();

    const card = await screen.findByRole('region', { name: 'Gợi ý định khoản' }, { timeout: 3000 });
    await userEvent.click(
      within(card).getByRole('button', { name: 'Dùng gợi ý 1: Lịch sử ghi sổ' }),
    );

    expect(screen.queryByText(/đã ngừng dùng/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines).toMatchObject([{ accountId: 'acc-6427' }, { accountId: 'acc-1121' }]);
  });

  it('asks for the project out of use beside its expense item, and not for a sub-item of it', async () => {
    await renderCopy({
      lines: [
        {
          ...rentLine,
          expenseItem: { id: 'ei-project', code: 'CP-DUAN', name: 'Chi phí cho dự án' },
        },
        bankLine,
      ],
      clearedFields: [
        { lineNo: 1, field: 'projectId' },
        { lineNo: 1, field: 'projectItemId' },
      ],
    });

    const title = 'Có 1 dòng dùng dự án đã ngừng dùng. Hãy chọn lại';
    expect(await screen.findByText(title)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));
    const box = screen.getByRole('combobox', { name: 'Dự án' });
    expect(box).toBeInvalid();
    expect(box).toHaveAccessibleDescription(STOPPED);
    await chooseInBox(box, 'DA001');

    expect(screen.queryByText(title)).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Hạng mục con' })).toBeValid();
  });

  it('fills in the dong of a payment once a source takes the place of the one out of use', async () => {
    const sent = await renderCopy({
      currencyCode: 'USD',
      lines: [
        { ...rentLine, debit: 2_515_025, expenseItem: RENT_ITEM },
        {
          ...bankLine,
          account: { id: 'acc-1122', code: '1122', name: 'Tiền gửi ngân hàng ngoại tệ' },
          credit: 0,
          foreignAmount: '100.00',
          rateType: EExchangeRateType.Book,
          fundSource: null,
        },
      ],
      clearedFields: [{ lineNo: 2, field: 'fundSourceId' }],
    });
    expect(
      await screen.findByText('Có 1 dòng dùng nguồn tiền đã ngừng dùng. Hãy chọn lại'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Số tiền Có dòng 2:' })).toBeInTheDocument();

    await chooseInCell('Nguồn tiền dòng 2', 'VCB02');

    expect(
      await screen.findByRole('button', { name: 'Số tiền Có dòng 2: 2.515.025' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/đã ngừng dùng/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ credit: 2_515_025, fundSourceId: 'fs-vcb-usd' });
  });

  it('asks for another document type when the one of the original is out of use', async () => {
    await renderCopy({
      documentType: null,
      clearedFields: [{ lineNo: null, field: 'documentTypeId' }],
    });
    const box = screen.getByRole('combobox', { name: 'Loại chứng từ' });
    const text = 'Loại chứng từ của bút toán gốc đã ngừng dùng. Hãy chọn lại';
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(box).toHaveAccessibleDescription(text);
    // Nothing was refused yet.
    expect(screen.queryByText('Chưa lưu được bút toán')).not.toBeInTheDocument();

    await userEvent.click(box);
    await userEvent.click(screen.getByRole('option', { name: 'Phiếu chi' }));

    expect(screen.queryByText(text)).not.toBeInTheDocument();
  });
});
