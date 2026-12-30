import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { focusManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  accountingLookupsFixture,
  bookRateFixture,
  foreignCashAccountFixture,
  makeAccount,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
  signInWith,
} from '@/test-utils';

import { NewEntryForm } from './new-entry-form';

import type { IBookRate, ICreateJournalEntryInput } from '@finny/shared';

const RENT = makeAccount({
  id: 'a-6427',
  code: '6427',
  name: 'Chi phí dịch vụ mua ngoài',
  requiresDepartment: false,
  requiresExpenseItem: false,
});
/** As the chart was loaded: "Theo dõi nguyên tệ" on, taken from 112. */
const DONG_BANK = makeAccount({
  ...foreignCashAccountFixture,
  id: 'a-1121',
  code: '1121',
  name: 'Tiền Việt Nam',
});
const DOLLAR_CASH = makeAccount({
  ...foreignCashAccountFixture,
  id: 'a-1112',
  code: '1112',
  name: 'Ngoại tệ',
});

const BALANCE_NOTE = 'Nguồn tiền Vietcombank 0071 370 456 (USD) còn 12.000,00 USD và 301.803.000 đ';
const READING_NOTE =
  'Đang lấy số dư và tỷ giá Ghi sổ của nguồn tiền Vietcombank 0071 370 456 (USD)…';
const FAILED_NOTE =
  'Chưa lấy được số dư và tỷ giá Ghi sổ của nguồn tiền Vietcombank 0071 370 456 (USD). Hãy nhập số tiền Việt hoặc bấm Thử lại';

/** The chart, and what each save sent. */
const serve = () => {
  const sent: ICreateJournalEntryInput[] = [];
  server.use(
    http.get('*/accounts', () =>
      HttpResponse.json([DOLLAR_CASH, DONG_BANK, foreignCashAccountFixture, RENT]),
    ),
    http.post('*/journal-entries', async ({ request }) => {
      sent.push((await request.json()) as ICreateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture, { status: 201 });
    }),
  );
  return sent;
};

/** What the fund source holds, by the posting date asked for; the dates, in order. */
const serveBookRate = (answer: (day: string) => IBookRate) => {
  const asked: string[] = [];
  server.use(
    http.get('*/journal-entries/book-rate', ({ request }) => {
      const day = new URL(request.url).searchParams.get('postingDate') ?? '';
      asked.push(day);
      return HttpResponse.json(answer(day));
    }),
  );
  return asked;
};

/** Holds each answer back until what it returns is called. */
const holdBookRate = () => {
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get('*/journal-entries/book-rate', async () => {
      await held;
      return HttpResponse.json(bookRateFixture);
    }),
  );
  return () => release();
};

const serveCurrency = (code: string, decimals: number) => {
  const { currencies } = accountingLookupsFixture;
  const currency = { code, name: code, decimals, isBase: false };
  server.use(
    http.get('*/accounting/lookups', () =>
      HttpResponse.json({ ...accountingLookupsFixture, currencies: [...currencies, currency] }),
    ),
  );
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

/** The place of each cell in a row of the table. */
const AT = { foreignAmount: 3, rateType: 4, rate: 5, debit: 6, credit: 7 } as const;

const getCell = (lineNo: number, column: keyof typeof AT): HTMLElement => {
  const rows = within(screen.getByRole('table', { name: 'Các dòng Nợ Có' })).getAllByRole('row');
  const row = rows.find(
    (item) => within(item).queryAllByRole('cell')[0]?.textContent === String(lineNo),
  );
  const cell = row && within(row).getAllByRole('cell')[AT[column]];
  if (!cell) throw new Error(`no ${column} on line ${lineNo}`);
  return cell;
};

const pickAccount = async (lineNo: number, code: string) => {
  await userEvent.click(
    screen.getByRole('button', { name: new RegExp(`^Tài khoản dòng ${lineNo}:`) }),
  );
  const box = screen.getByRole('combobox', { name: `Tài khoản dòng ${lineNo}` });
  await userEvent.clear(box);
  await userEvent.type(box, code);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(code) }));
};

const typeCell = async (column: string, lineNo: number, amount: string) => {
  const name = `${column} dòng ${lineNo}`;
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}:`) }));
  const box = screen.getByRole('textbox', { name });
  await userEvent.clear(box);
  if (amount) await userEvent.type(box, amount);
  await userEvent.tab();
};

const searchFundSources = async (lineNo: number, text: string) => {
  const name = `Nguồn tiền dòng ${lineNo}`;
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}:`) }));
  await userEvent.type(screen.getByRole('combobox', { name }), text);
};

/** VCB01 holds dong, VCB02 dollars. */
const pickFundSource = async (lineNo: number, code: 'VCB01' | 'VCB02') => {
  await searchFundSources(lineNo, code);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(code) }));
};

const pickRateType = async (lineNo: number, rateType: string) => {
  const name = `Loại tỷ giá dòng ${lineNo}`;
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}:`) }));
  await userEvent.click(screen.getByRole('option', { name: rateType }));
};

const pickCurrency = async (code: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: 'Loại tiền' }));
  await userEvent.click(screen.getByRole('option', { name: code }));
};

/** Rent of 2.515.025 đ on line 1, paid out of the dollar account on line 2. */
const startPayment = async () => {
  await pickCurrency('USD');
  await pickAccount(1, '6427');
  await typeCell('Số tiền Nợ', 1, '2515025');
  await pickAccount(2, '1122');
};

/** 100 USD out of VCB02 on line 2, which is at "Ghi sổ" as money going out. */
const payFromDollars = async () => {
  await startPayment();
  await typeCell('Số nguyên tệ', 2, '100');
  await pickFundSource(2, 'VCB02');
};

const saveDraft = () => userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

const scrollIntoView = vi.fn<Element['scrollIntoView']>();

beforeAll(() => {
  Element.prototype.scrollIntoView = scrollIntoView;
});

describe('lines of an entry in a foreign currency (UC 4.2 bước 5)', () => {
  it('works the rate out of the two amounts typed, and sends no rate', async () => {
    const sent = serve();
    await renderForm();
    await pickCurrency('USD');
    await pickAccount(1, '1122');
    expect(getCell(1, 'rateType')).toHaveTextContent('Thực tế');

    await typeCell('Số nguyên tệ', 1, '1000');
    expect(getCell(1, 'rate')).toBeEmptyDOMElement();
    await typeCell('Số tiền Nợ', 1, '25400500');
    expect(getCell(1, 'rate')).toHaveTextContent('25.400,5');
    expect(screen.queryByRole('button', { name: /^Tỷ giá dòng 1/ })).not.toBeInTheDocument();
    await pickAccount(2, '6427');
    await typeCell('Số tiền Có', 2, '25400500');
    expect(getCell(2, 'rate')).toBeEmptyDOMElement();
    await saveDraft();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      currencyCode: 'USD',
      lines: [
        { accountId: 'acc-1122', debit: 25_400_500, foreignAmount: '1000', rateType: 'ACTUAL' },
        { accountId: 'a-6427', credit: 25_400_500, foreignAmount: null, rateType: null },
      ],
    });
    expect(sent[0]).not.toHaveProperty('exchangeRate');
    expect(sent[0]?.lines[0]).not.toHaveProperty('lineExchangeRate');
  });

  it('fills in the dong paid out at the book rate of the fund source, and says what it holds', async () => {
    serve();
    await renderForm();
    await payFromDollars();

    expect(getCell(2, 'rateType')).toHaveTextContent('Ghi sổ');
    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.515.025'));
    expect(getCell(2, 'rate')).toHaveTextContent('25.150,25');
    expect(screen.getByText(BALANCE_NOTE)).toBeInTheDocument();
    expect(screen.getByText('Chênh lệch Nợ Có: 0')).toBeInTheDocument();
  });

  it('keeps the dong typed over, until the amount they come from changes', async () => {
    const sent = serve();
    await renderForm();
    await payFromDollars();
    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.515.025'));

    await typeCell('Số tiền Có', 2, '2520000');
    expect(getCell(2, 'rate')).toHaveTextContent('25.200');
    await typeCell('Số nguyên tệ', 2, '200');
    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('5.030.050'));
    await typeCell('Số tiền Có', 2, '2520000');
    await saveDraft();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ credit: 2_520_000, foreignAmount: '200' });
  });

  it('leaves the dong to the user when the fund source holds less, and still saves (5e)', async () => {
    const sent = serve();
    serveBookRate(() => ({ rate: '25400.000000', foreignBalance: '200.00', balance: 5_080_000 }));
    await renderForm();
    await payFromDollars();
    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.540.000'));

    await typeCell('Số nguyên tệ', 2, '500');

    expect(
      await screen.findByText(
        'Dòng 2: nguồn tiền Vietcombank 0071 370 456 (USD) chỉ còn 200,00 USD, dòng này chi 500,00 USD. Hãy kiểm lại số nguyên tệ',
      ),
    ).toHaveAttribute('role', 'status');
    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent(/^$/));
    expect(
      screen.getByText('Nguồn tiền Vietcombank 0071 370 456 (USD) còn 200,00 USD và 5.080.000 đ'),
    ).toBeInTheDocument();
    await typeCell('Số tiền Có', 2, '12700000');
    await saveDraft();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ credit: 12_700_000, foreignAmount: '500' });
  });

  it('fills the dong in again on another posting date', async () => {
    serve();
    const asked = serveBookRate((day) => ({
      ...bookRateFixture,
      rate: day === '2027-02-01' ? '26000.000000' : '25150.250000',
    }));
    await renderForm();
    await payFromDollars();
    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.515.025'));

    const postingDate = screen.getByRole('textbox', { name: 'Ngày hạch toán' });
    await userEvent.clear(postingDate);
    await userEvent.type(postingDate, '01/02/2027');

    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.600.000'));
    expect(new Set(asked).size).toBe(2);
  });

  it('fills the dong in once the type is changed to "Ghi sổ"', async () => {
    serve();
    await renderForm();
    await startPayment();
    await pickRateType(2, 'Thực tế');
    await typeCell('Số nguyên tệ', 2, '100');
    await pickFundSource(2, 'VCB02');
    expect(getCell(2, 'credit')).toHaveTextContent(/^$/);
    expect(screen.queryByText(BALANCE_NOTE)).not.toBeInTheDocument();

    await pickRateType(2, 'Ghi sổ');

    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.515.025'));
  });

  it('takes any type on either side, and keeps the one chosen as the line changes', async () => {
    const sent = serve();
    await renderForm();
    await payFromDollars();
    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.515.025'));

    await pickRateType(2, 'Hợp đồng');
    await typeCell('Số tiền Nợ', 2, '2500000');
    await typeCell('Số tiền Có', 2, '');
    expect(getCell(2, 'rateType')).toHaveTextContent('Hợp đồng');
    await pickRateType(2, 'Ghi sổ');
    await saveDraft();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ debit: 2_500_000, credit: 0, rateType: 'BOOK' });
  });

  it('takes the dong filled in back once the line is typed on "Nợ"', async () => {
    serve();
    await renderForm();
    await payFromDollars();
    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.515.025'));

    await typeCell('Số tiền Nợ', 2, '2500000');

    expect(getCell(2, 'credit')).toHaveTextContent(/^$/);
    expect(getCell(2, 'rateType')).toHaveTextContent('Thực tế');
  });

  it('leaves no old dong when the book rate cannot be read, and fills them in on "Thử lại"', async () => {
    serve();
    await renderForm();
    await payFromDollars();
    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.515.025'));
    server.use(http.get('*/journal-entries/book-rate', () => HttpResponse.error()));

    await typeCell('Số nguyên tệ', 2, '200');

    expect(await screen.findByRole('alert')).toHaveTextContent(FAILED_NOTE);
    expect(getCell(2, 'credit')).toHaveTextContent(/^$/);
    expect(screen.queryByText(BALANCE_NOTE)).not.toBeInTheDocument();

    serveBookRate(() => bookRateFixture);
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('5.030.050'));
    expect(screen.getByText(BALANCE_NOTE)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps "Thử lại" when the user comes back to the window: only it fills the dong in', async () => {
    serve();
    server.use(http.get('*/journal-entries/book-rate', () => HttpResponse.error()));
    await renderForm();
    await payFromDollars();
    expect(await screen.findByRole('alert')).toHaveTextContent(FAILED_NOTE);

    const asked = serveBookRate(() => bookRateFixture);
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.515.025'));
    expect(asked).toHaveLength(1);
  });

  it('waits for the dong being filled in before it sends the entry, once, and says so', async () => {
    const sent = serve();
    await renderForm();
    await payFromDollars();
    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.515.025'));
    const release = holdBookRate();

    await typeCell('Số nguyên tệ', 2, '200');
    // Dong of the amount before would be worse than none.
    expect(getCell(2, 'credit')).toHaveTextContent(/^$/);
    await saveDraft();
    expect(await screen.findByText(READING_NOTE)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đang lưu…' })).toBeDisabled();
    expect(sent).toHaveLength(0);
    release();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({ credit: 5_030_050, foreignAmount: '200' });
  });

  it('checks the form again after waiting: it can be typed in meanwhile', async () => {
    const sent = serve();
    const release = holdBookRate();
    await renderForm();
    await payFromDollars();
    await saveDraft();

    await userEvent.clear(screen.getByRole('textbox', { name: 'Ngày hạch toán' }));
    release();

    expect(
      await screen.findByText('Chưa nhập Ngày hạch toán. Hãy nhập Ngày hạch toán'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu nháp' })).toBeEnabled();
    expect(sent).toHaveLength(0);
  });

  it('keeps the dong filled in while their cell was open', async () => {
    serve();
    const release = holdBookRate();
    await renderForm();
    await payFromDollars();
    await userEvent.click(screen.getByRole('button', { name: /^Số tiền Có dòng 2:/ }));

    release();
    expect(await screen.findByText(BALANCE_NOTE)).toBeInTheDocument();
    await userEvent.tab();

    expect(getCell(2, 'credit')).toHaveTextContent('2.515.025');
  });

  it('keeps the dong typed while the book rate was being read', async () => {
    serve();
    const release = holdBookRate();
    await renderForm();
    await payFromDollars();
    await typeCell('Số tiền Có', 2, '2520000');

    release();

    expect(await screen.findByText(BALANCE_NOTE)).toBeInTheDocument();
    expect(getCell(2, 'credit')).toHaveTextContent('2.520.000');
  });

  it('fills in the rows that wait for the answer, wherever they are by then', async () => {
    serve();
    const release = holdBookRate();
    await renderForm();
    await payFromDollars();
    await userEvent.click(screen.getByRole('button', { name: 'Sao chép dòng 2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Xóa dòng 1' }));

    release();

    await waitFor(() => expect(getCell(1, 'credit')).toHaveTextContent('2.515.025'));
    expect(getCell(2, 'credit')).toHaveTextContent('2.515.025');
  });

  it('drops the foreign amounts with the currency, and keeps the dong', async () => {
    const sent = serve();
    serveCurrency('EUR', 2);
    await renderForm();
    await payFromDollars();
    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.515.025'));

    await pickCurrency('EUR');
    expect(getCell(2, 'foreignAmount')).toHaveTextContent(/^$/);
    expect(getCell(2, 'rate')).toBeEmptyDOMElement();
    expect(getCell(2, 'credit')).toHaveTextContent('2.515.025');
    await saveDraft();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({
      credit: 2_515_025,
      foreignAmount: null,
      // It holds dollars.
      fundSourceId: null,
    });
  });

  it('keeps cash in dong out of the currency, paid out of a source in dong', async () => {
    const sent = serve();
    await renderForm();
    await startPayment();
    await pickAccount(2, '1121');
    expect(getCell(2, 'foreignAmount')).toBeEmptyDOMElement();
    expect(getCell(2, 'rateType')).toBeEmptyDOMElement();

    await searchFundSources(2, 'VCB');
    expect(await screen.findByRole('option', { name: /VCB01/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /VCB02/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: /VCB01/ }));
    await typeCell('Số tiền Có', 2, '2515025');
    await saveDraft();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[1]).toMatchObject({
      accountId: 'a-1121',
      fundSourceId: 'fs-vcb',
      foreignAmount: null,
      rateType: null,
    });
  });

  it('drops a fund source in another currency than the one the line turns to', async () => {
    const sent = serve();
    await renderForm();
    await payFromDollars();
    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.515.025'));

    await pickAccount(2, '1121');
    await saveDraft();
    await waitFor(() => expect(sent).toHaveLength(1));
    await pickFundSource(2, 'VCB01');
    await pickAccount(2, '1122');
    await saveDraft();
    await waitFor(() => expect(sent).toHaveLength(2));

    // Dollars on an account in dong, then dong on one in dollars.
    expect(sent.map(({ lines }) => lines[1])).toMatchObject([
      { accountId: 'a-1121', fundSourceId: null, rateType: null },
      { accountId: 'acc-1122', fundSourceId: null, rateType: 'BOOK' },
    ]);
  });

  it('drops a fund source in dong from a foreign cash account once the entry is in dollars', async () => {
    const sent = serve();
    await renderForm();
    await pickAccount(1, '1121');
    await pickFundSource(1, 'VCB01');
    await pickAccount(2, '1121');
    await pickFundSource(2, 'VCB01');
    await pickAccount(2, '1122');

    await pickCurrency('USD');
    await saveDraft();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines).toMatchObject([
      { accountId: 'a-1121', fundSourceId: 'fs-vcb' },
      { accountId: 'acc-1122', fundSourceId: null },
    ]);
  });

  it('picks "Thực tế" or "Ghi sổ" again on another account, and fills the dong in with it', async () => {
    serve();
    await renderForm();
    await startPayment();
    await pickRateType(2, 'Thực tế');
    await typeCell('Số nguyên tệ', 2, '100');
    await pickFundSource(2, 'VCB02');

    await pickAccount(2, '1112');

    expect(getCell(2, 'rateType')).toHaveTextContent('Ghi sổ');
    await waitFor(() => expect(getCell(2, 'credit')).toHaveTextContent('2.515.025'));
    await pickRateType(2, 'Hợp đồng');
    await pickAccount(2, '1122');
    expect(getCell(2, 'rateType')).toHaveTextContent('Hợp đồng');
  });

  it('takes two decimals at most, also of a currency that has three', async () => {
    const sent = serve();
    serveCurrency('KWD', 3);
    await renderForm();
    await pickCurrency('KWD');
    await pickAccount(1, '1122');

    await typeCell('Số nguyên tệ', 1, '1,234');
    expect(getCell(1, 'foreignAmount')).toHaveTextContent(/^1,23$/);
    await saveDraft();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[0]).toMatchObject({ foreignAmount: '1.23' });
  });

  it('opens the details of a line from their first box', async () => {
    serve();
    await renderForm();
    await pickCurrency('USD');
    await pickAccount(1, '6427');

    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));

    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'nearest', inline: 'start' });
    expect(scrollIntoView.mock.contexts.at(-1)).toContainElement(
      screen.getByRole('textbox', { name: 'Diễn giải dòng' }),
    );
  });

  it('is typed line by line: "Cặp Nợ Có" cannot be chosen', async () => {
    serve();
    await renderForm();
    expect(screen.getByRole('radio', { name: 'Cặp Nợ Có' })).toBeEnabled();

    await pickCurrency('USD');

    expect(screen.getByRole('radio', { name: 'Từng dòng' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Cặp Nợ Có' })).toBeDisabled();
  });
});
