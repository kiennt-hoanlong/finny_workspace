import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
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

const RENT = makeAccount({
  id: 'a-6427',
  code: '6427',
  name: 'Chi phí dịch vụ mua ngoài',
  requiresDepartment: false,
});
const USD_BANK = makeAccount({
  id: 'a-1122',
  code: '1122',
  name: 'Tiền gửi ngoại tệ',
  requiresDepartment: false,
  requiresExpenseItem: false,
  requiresCashSource: true,
  tracksForeignCurrency: true,
});

/** The chart, and what each save sent. */
const serve = () => {
  const sent: ICreateJournalEntryInput[] = [];
  server.use(
    http.get('*/accounts', () => HttpResponse.json([USD_BANK, RENT])),
    http.post('*/journal-entries', async ({ request }) => {
      sent.push((await request.json()) as ICreateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture, { status: 201 });
    }),
  );
  return sent;
};

const renderForm = async () => {
  signInWith(
    [EPermissionAction.View, EPermissionAction.Create].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
  );
  renderWithProviders(
    <NewEntryForm loading={<p>loading form</p>} renderError={() => <p>failed</p>} />,
    { locale: 'vi', route: '/ledger/entries/new' },
  );
  await screen.findByRole('textbox', { name: 'Số chứng từ' });
};

const getRow = (lineNo: number) => {
  const rows = within(screen.getByRole('table', { name: 'Các dòng Nợ Có' })).getAllByRole('row');
  const row = rows.find(
    (item) => within(item).queryAllByRole('cell')[0]?.textContent === String(lineNo),
  );
  if (!row) throw new Error(`no line ${lineNo}`);
  return row;
};

const pickAccount = async (lineNo: number, code: string) => {
  await userEvent.click(
    screen.getByRole('button', { name: new RegExp(`^Tài khoản dòng ${lineNo}:`) }),
  );
  await userEvent.type(screen.getByRole('combobox', { name: `Tài khoản dòng ${lineNo}` }), code);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(code) }));
};

const typeCell = async (column: string, lineNo: number, amount: string) => {
  const name = `${column} dòng ${lineNo}`;
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}:`) }));
  await userEvent.type(screen.getByRole('textbox', { name }), amount);
  await userEvent.tab();
};

/** USD at 25.000, then line 1 in dong and line 2 on the dollar account. */
const fillInDollars = async () => {
  await userEvent.click(screen.getByRole('combobox', { name: 'Loại tiền' }));
  await userEvent.click(screen.getByRole('option', { name: 'USD' }));
  await userEvent.type(screen.getByRole('textbox', { name: 'Tỷ giá' }), '25000');
  await userEvent.tab();
  await pickAccount(1, '6427');
  await typeCell('Số tiền Nợ', 1, '2512500');
  await pickAccount(2, '1122');
};

/** 100 USD out of VCB02 on line 2, at "Ghi sổ". */
const payFromDollars = async () => {
  await fillInDollars();
  await typeCell('Số nguyên tệ', 2, '100');
  await userEvent.click(screen.getByRole('button', { name: 'Chuyển dòng 2 sang cột Số tiền Có' }));
  await userEvent.click(screen.getByRole('button', { name: /^Nguồn tiền dòng 2:/ }));
  await userEvent.type(screen.getByRole('combobox', { name: 'Nguồn tiền dòng 2' }), 'VCB02');
  await userEvent.click(await screen.findByRole('option', { name: /VCB02/ }));
  await userEvent.click(screen.getByRole('button', { name: /^Loại tỷ giá dòng 2:/ }));
  await userEvent.click(screen.getByRole('combobox', { name: 'Loại tỷ giá dòng 2' }));
  await userEvent.click(screen.getByRole('option', { name: 'Ghi sổ' }));
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('lines of an entry in a foreign currency (T02.7)', () => {
  it('works the dong out of the foreign amount and the rate, on the side chosen', async () => {
    const sent = serve();
    await renderForm();
    await fillInDollars();

    expect(screen.getByText('Kiểu nhập: Từng dòng · loại tiền USD')).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Cặp Nợ Có' })).not.toBeInTheDocument();
    await typeCell('Số nguyên tệ', 2, '100,5');
    expect(within(getRow(2)).getAllByRole('cell')[6]).toHaveTextContent('2.512.500');
    await userEvent.click(
      screen.getByRole('button', { name: 'Chuyển dòng 2 sang cột Số tiền Có' }),
    );
    expect(within(getRow(2)).getAllByRole('cell')[7]).toHaveTextContent('2.512.500');
    expect(screen.getByText('Chênh lệch Nợ Có: 0')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      currencyCode: 'USD',
      exchangeRate: '25000',
      lines: [
        { accountId: 'a-6427', debit: 2_512_500, credit: 0, foreignAmount: null, rateType: null },
        {
          accountId: 'a-1122',
          debit: 0,
          credit: 2_512_500,
          foreignAmount: '100.5',
          lineExchangeRate: '25000',
          rateType: 'ACTUAL',
          rateOverrideReason: null,
        },
      ],
    });
  });

  it('takes the "Ghi sổ" rate of the fund source on money going out', async () => {
    serve();
    await renderForm();
    await payFromDollars();

    await waitFor(() =>
      expect(within(getRow(2)).getAllByRole('cell')[7]).toHaveTextContent('2.515.025'),
    );
    expect(within(getRow(2)).getAllByRole('cell')[5]).toHaveTextContent('25.150,25');
  });

  it('keeps the rate and says so when the fund source has no foreign currency left', async () => {
    serve();
    server.use(
      http.get('*/journal-entries/book-rate', () =>
        HttpResponse.json({ rate: null, foreignBalance: '0.00', balance: 0 }),
      ),
    );
    await renderForm();
    await payFromDollars();

    expect(
      await screen.findByText(
        'Nguồn tiền của dòng 2 chưa có số dư ngoại tệ nên chưa có tỷ giá Ghi sổ. Hãy nhập tỷ giá',
      ),
    ).toBeInTheDocument();
    expect(within(getRow(2)).getAllByRole('cell')[7]).toHaveTextContent('2.500.000');
  });

  it('asks for the "Ghi sổ" rate again on another posting date', async () => {
    serve();
    const asked: string[] = [];
    server.use(
      http.get('*/journal-entries/book-rate', ({ request }) => {
        const day = new URL(request.url).searchParams.get('postingDate') ?? '';
        asked.push(day);
        const rate = day === '2027-02-01' ? '26000.000000' : '25150.250000';
        return HttpResponse.json({ rate, foreignBalance: '2000.00', balance: 50_300_500 });
      }),
    );
    await renderForm();
    await payFromDollars();
    await waitFor(() =>
      expect(within(getRow(2)).getAllByRole('cell')[7]).toHaveTextContent('2.515.025'),
    );

    const postingDate = screen.getByRole('textbox', { name: 'Ngày hạch toán' });
    await userEvent.clear(postingDate);
    await userEvent.type(postingDate, '01/02/2027');

    await waitFor(() =>
      expect(within(getRow(2)).getAllByRole('cell')[7]).toHaveTextContent('2.600.000'),
    );
    expect(asked).toHaveLength(2);
  });

  it('names the rate of the entry and of the line that is missing', async () => {
    const sent = serve();
    await renderForm();
    await userEvent.click(screen.getByRole('combobox', { name: 'Loại tiền' }));
    await userEvent.click(screen.getByRole('option', { name: 'USD' }));
    await pickAccount(1, '1122');
    await typeCell('Số nguyên tệ', 1, '100');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    expect(await screen.findByText('Chưa nhập Tỷ giá. Hãy nhập Tỷ giá')).toBeInTheDocument();
    expect(screen.getByText('Dòng 1: chưa nhập Tỷ giá. Hãy nhập Tỷ giá')).toBeInTheDocument();
    expect(sent).toHaveLength(0);
  });

  it('asks for the foreign amount before sending anything', async () => {
    const sent = serve();
    await renderForm();
    await fillInDollars();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    expect(
      await screen.findByText('Dòng 2: chưa nhập Số nguyên tệ. Hãy nhập Số nguyên tệ'),
    ).toBeInTheDocument();
    expect(sent).toHaveLength(0);
  });
});
