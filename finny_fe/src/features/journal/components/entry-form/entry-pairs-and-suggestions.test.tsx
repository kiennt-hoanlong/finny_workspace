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
  makeAccount,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
  signInWith,
} from '@/test-utils';

import { NewEntryForm } from './new-entry-form';

import type { ICreateJournalEntryInput } from '@finny/shared';

/** The accounts of the suggestions of the fixture are `acc-6427` and `acc-1121`. */
const RENT = makeAccount({
  id: 'acc-6427',
  code: '6427',
  name: 'Chi phí dịch vụ mua ngoài',
  requiresDepartment: false,
});
const BANK = makeAccount({
  id: 'acc-1121',
  code: '1121',
  name: 'Tiền gửi ngân hàng VND',
  requiresDepartment: false,
  requiresExpenseItem: false,
});
const PAYABLE = makeAccount({
  id: 'acc-331',
  code: '331',
  name: 'Phải trả người bán',
  tracksPartner: true,
  requiresDepartment: false,
  requiresExpenseItem: false,
  dueDateSource: EAccountDueDateSource.PaymentTermPayable,
});
const VAT = makeAccount({
  id: 'acc-133',
  code: '133',
  name: 'Thuế GTGT được khấu trừ',
  requiresDepartment: false,
  requiresExpenseItem: false,
});

const fin13 = (...actions: EPermissionAction[]) =>
  [EPermissionAction.View, ...actions].map((action) =>
    composePermissionCode(EAuditModule.Fin13, action),
  );

const serve = () => {
  const sent: ICreateJournalEntryInput[] = [];
  server.use(
    http.get('*/accounts', () => HttpResponse.json([BANK, VAT, PAYABLE, RENT])),
    http.post('*/journal-entries', async ({ request }) => {
      sent.push((await request.json()) as ICreateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture, { status: 201 });
    }),
  );
  return sent;
};

const renderForm = async () => {
  signInWith(fin13(EPermissionAction.Create, EPermissionAction.Post));
  const sent = serve();
  renderWithProviders(
    <NewEntryForm loading={<p>loading form</p>} renderError={() => <p>failed</p>} />,
    { locale: 'vi', route: '/ledger/entries/new' },
  );
  await screen.findByRole('textbox', { name: 'Số chứng từ' });
  return sent;
};

const getRow = (lineNo: number) => {
  const rows = within(screen.getByRole('table', { name: 'Các dòng Nợ Có' })).getAllByRole('row');
  const row = rows.find(
    (item) => within(item).queryAllByRole('cell')[0]?.textContent === String(lineNo),
  );
  if (!row) throw new Error(`no line ${lineNo}`);
  return row;
};

const pickAccount = async (column: string, lineNo: number, code: string) => {
  const name = `${column} dòng ${lineNo}`;
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}:`) }));
  await userEvent.type(screen.getByRole('combobox', { name }), code);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(code) }));
};

const typeAmount = async (lineNo: number, amount: string) => {
  const name = `Số tiền dòng ${lineNo}`;
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}:`) }));
  await userEvent.type(screen.getByRole('textbox', { name }), amount);
  await userEvent.tab();
};

const scrollIntoView = vi.fn<Element['scrollIntoView']>();

beforeAll(() => {
  Element.prototype.scrollIntoView = scrollIntoView;
});

describe('NewEntryForm, "Cặp Nợ Có"', () => {
  it('sends each pair as two lines of one pairNo, and locks the way once a row is typed', async () => {
    const sent = await renderForm();

    await userEvent.click(screen.getByRole('radio', { name: 'Cặp Nợ Có' }));
    expect(screen.getByRole('columnheader', { name: 'Tài khoản Nợ' })).toBeInTheDocument();
    await pickAccount('Tài khoản Nợ', 1, '6427');
    await pickAccount('Tài khoản Có', 1, '331');
    await typeAmount(1, '30000000');
    await pickAccount('Tài khoản Nợ', 2, '133');
    await pickAccount('Tài khoản Có', 2, '331');
    await typeAmount(2, '3000000');

    expect(screen.getByText('Tổng Nợ 33.000.000 · Tổng Có 33.000.000')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Từng dòng' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      inputMode: 'PAIR',
      lines: [
        { pairNo: 1, accountId: 'acc-6427', debit: 30_000_000, credit: 0 },
        { pairNo: 1, accountId: 'acc-331', debit: 0, credit: 30_000_000 },
        { pairNo: 2, accountId: 'acc-133', debit: 3_000_000, credit: 0 },
        { pairNo: 2, accountId: 'acc-331', debit: 0, credit: 3_000_000 },
      ],
    });
  });

  it('opens the details of each side with the boxes its account asks for', async () => {
    await renderForm();
    await userEvent.click(screen.getByRole('radio', { name: 'Cặp Nợ Có' }));
    await pickAccount('Tài khoản Nợ', 1, '6427');
    await pickAccount('Tài khoản Có', 1, '331');

    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));

    // From the first box: the button is at the far end of the table.
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'nearest', inline: 'start' });
    const debit = screen.getByRole('region', { name: 'Chi tiết bên Nợ' });
    const credit = screen.getByRole('region', { name: 'Chi tiết bên Có' });
    expect(within(debit).getByRole('combobox', { name: 'Hạng mục chi phí' })).toBeInTheDocument();
    expect(within(credit).getByRole('combobox', { name: 'Đối tác' })).toBeInTheDocument();
    // The employee and the due date of 331 are typed in the row itself.
    expect(within(credit).queryByText('Hạn thanh toán')).not.toBeInTheDocument();
    expect(
      within(getRow(1)).getByRole('button', { name: /^Hạn thanh toán dòng 1:/ }),
    ).toBeInTheDocument();
  });

  it('says which account of a pair is missing', async () => {
    const sent = await renderForm();
    await userEvent.click(screen.getByRole('radio', { name: 'Cặp Nợ Có' }));
    await pickAccount('Tài khoản Nợ', 1, '6427');
    await typeAmount(1, '1000000');
    await pickAccount('Tài khoản Có', 2, '6427');
    await typeAmount(2, '1000000');

    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    expect(
      await screen.findByText('Dòng 1: chưa chọn Tài khoản Có. Hãy chọn Tài khoản Có'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Dòng 2: chưa chọn Tài khoản Nợ. Hãy chọn Tài khoản Nợ'),
    ).toBeInTheDocument();
    expect(sent).toHaveLength(0);
  });
});

describe('PostingSuggestionsCard', () => {
  it('fills only the rows without an account, with the expense item used last', async () => {
    await renderForm();
    expect(screen.queryByRole('region', { name: 'Gợi ý định khoản' })).not.toBeInTheDocument();
    await pickAccount('Tài khoản', 1, '133');

    await userEvent.type(
      screen.getByRole('textbox', { name: 'Diễn giải' }),
      'Thuê văn phòng tháng 2',
    );
    const card = await screen.findByRole('region', { name: 'Gợi ý định khoản' }, { timeout: 3000 });
    expect(within(card).getByText('Nghiệp vụ mẫu: Trả tiền thuê văn phòng')).toBeInTheDocument();
    await userEvent.click(
      within(card).getByRole('button', { name: 'Dùng gợi ý 1: Lịch sử ghi sổ' }),
    );

    expect(within(getRow(1)).getByText('133')).toBeInTheDocument();
    expect(within(getRow(2)).getByText('6427')).toBeInTheDocument();
    expect(within(getRow(2)).getByText('Thuê văn phòng')).toBeInTheDocument();
    expect(within(getRow(3)).getByText('1121')).toBeInTheDocument();
  });

  it('records the template a suggestion comes from', async () => {
    await renderForm();
    await userEvent.type(screen.getByRole('textbox', { name: 'Diễn giải' }), 'Thuê văn phòng');
    const card = await screen.findByRole('region', { name: 'Gợi ý định khoản' }, { timeout: 3000 });

    await userEvent.click(
      within(card).getByRole('button', {
        name: 'Dùng gợi ý 2: Nghiệp vụ mẫu: Trả tiền thuê văn phòng',
      }),
    );

    expect(screen.getByRole('textbox', { name: 'Nghiệp vụ mẫu' })).toHaveValue(
      'Trả tiền thuê văn phòng',
    );
    expect(within(getRow(1)).getByText('6427')).toBeInTheDocument();
    expect(within(getRow(2)).getByText('1121')).toBeInTheDocument();
  });
});
