import {
  EApiErrorCode,
  EBooksVersion,
  ELedgerPartnerCode,
  ELedgerPartnerScope,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  accountLedgerFixture,
  emptyAccountLedgerFixture,
  makeAccountLedgerPrint,
  maskedPayrollLedgerFixture,
  midPeriodAccountLedgerFixture,
  mindraFixture,
  renderWithProviders,
  server,
  signInWith,
  subLedgerFixture,
} from '@/test-utils';

import { AccountLedgerPrintButton } from './account-ledger-print';

import type { IAccountLedgerPrint } from '@finny/shared';
import type { ComponentProps } from 'react';

const DAYS = { from: '2027-01-01', to: '2027-01-31' };
const PAYABLES = { accountId: 'acc-331', ...DAYS };
const SONG_HONG = { id: 'pt-150', code: 'DT00150', name: 'Công ty TNHH Sông Hồng' };
const AN = { id: 'emp-12', code: 'NV0012', name: 'Nguyễn Văn An' };

/** Answers each print with `print`, and keeps the query it was asked with. */
const answerWith = (print: IAccountLedgerPrint): Record<string, string>[] => {
  const asked: Record<string, string>[] = [];
  server.use(
    http.post('*/ledger/accounts/:accountId/prints', ({ request }) => {
      asked.push(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json(print);
    }),
  );
  return asked;
};

const renderButton = (props: Partial<ComponentProps<typeof AccountLedgerPrintButton>> = {}) =>
  renderWithProviders(
    <AccountLedgerPrintButton kind="general" partnerCode="current" request={PAYABLES} {...props} />,
    { locale: 'vi' },
  );

const pressPrint = async (): Promise<HTMLElement> => {
  await userEvent.click(await screen.findByRole('button', { name: 'In' }));
  return screen.findByRole('table');
};

const rowsOf = (table: HTMLElement): (string | null)[][] =>
  within(table)
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent));

describe('AccountLedgerPrintButton (UC 4.7 bước 7)', () => {
  beforeEach(() => {
    signInWith([], mindraFixture);
    vi.spyOn(window, 'print').mockImplementation(() => undefined);
  });

  it('prints "Sổ cái" on mẫu S03b-DN, its balances and lines as on screen', async () => {
    const asked = answerWith(makeAccountLedgerPrint(accountLedgerFixture));
    renderButton();
    const table = await pressPrint();

    expect(asked).toEqual([DAYS]);
    expect(
      screen.getByRole('heading', { name: 'Sổ cái tài khoản 331 · Phải trả cho người bán' }),
    ).toBeInTheDocument();
    expect(
      [
        'Pháp nhân: Mindra',
        'Mẫu S03b-DN',
        'Người in: Trần Thị Bình',
        'In lúc 31/01/2027 17:00',
        'Từ 01/01/2027 đến 31/01/2027 · Bộ lọc: Version gốc',
        'Kỳ chưa khóa, số liệu còn thay đổi',
        'Người lập sổ',
        'Kế toán trưởng',
        'Người đại diện theo pháp luật',
      ].filter((text) => !screen.queryByText(text)),
    ).toEqual([]);
    expect(rowsOf(table)).toEqual([
      [
        'Ngày hạch toán',
        'Số bút toán, số chứng từ',
        'Diễn giải',
        'Tài khoản đối ứng',
        'Nợ',
        'Có',
        'Số dư',
      ],
      ['', '', 'Số dư đầu kỳ', '', '', '', '120.000.000 Có'],
      [
        '12/01/2027',
        'BT-2027-00002 · PKT-2027-00002',
        'Thuê văn phòng tháng 1',
        '6427, 133',
        '',
        '33.000.000',
        '153.000.000 Có',
      ],
      [
        '15/01/2027',
        'BT-2027-00003 · PKT-2027-00003',
        'Trả nợ Minh An',
        '1121',
        '25.000.000',
        '',
        '128.000.000 Có',
      ],
      [
        '20/01/2027',
        'BT-2027-00004 · PKT-2027-00004',
        'Phí dịch vụ kế toán tháng 1',
        '6427, 133',
        '',
        '2.200.000',
        '130.200.000 Có',
      ],
      ['', '', 'Cộng phát sinh', '', '25.000.000', '35.200.000', ''],
      ['', '', 'Số dư cuối kỳ', '', '', '', '130.200.000 Có'],
    ]);
    await waitFor(() => expect(window.print).toHaveBeenCalledTimes(1));
  });

  it('names every filter of "Sổ chi tiết", and the partners by the codes on screen', async () => {
    const lines = subLedgerFixture.lines.map((line) => ({
      ...line,
      partner: line.partner && { ...line.partner, postedCode: 'KH-03' },
    }));
    const asked = answerWith({
      ...makeAccountLedgerPrint(
        { ...subLedgerFixture, lines },
        {
          partner: SONG_HONG,
          employee: { id: 'emp-12', code: 'NV0012', name: 'Nguyễn Văn An' },
          fundSource: { id: 'fs-vcb', code: 'VCB01', name: 'Vietcombank' },
        },
      ),
      hasOpenPeriod: false,
    });
    renderButton({
      kind: 'sub',
      partnerCode: 'posted',
      request: {
        ...PAYABLES,
        version: EBooksVersion.Misa,
        partnerId: SONG_HONG.id,
        partnerScope: ELedgerPartnerScope.OriginalOnly,
        employeeId: 'emp-12',
        fundSourceId: 'fs-vcb',
        q: 'thuê',
      },
    });
    const table = await pressPrint();

    expect(asked[0]).toMatchObject({ partnerCode: ELedgerPartnerCode.Posted, q: 'thuê' });
    expect(
      screen.getByRole('heading', { name: 'Sổ chi tiết tài khoản 331 · Phải trả cho người bán' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Bộ lọc: Version MISA, đối tác DT00150 Công ty TNHH Sông Hồng, theo mã gốc, nhân viên NV0012 Nguyễn Văn An, nguồn tiền VCB01 Vietcombank, tìm "thuê", hiện mã đối tác lúc ghi sổ$/,
      ),
    ).toBeInTheDocument();
    expect(rowsOf(table)[2]?.[2]).toBe('KH-03 · Thuê văn phòng tháng 1');
    expect(screen.queryByText('Kỳ chưa khóa, số liệu còn thay đổi')).not.toBeInTheDocument();
  });

  it('has no balance under a department, a project or an expense item (4a)', async () => {
    answerWith(
      makeAccountLedgerPrint(
        {
          ...accountLedgerFixture,
          openingBalance: null,
          lines: accountLedgerFixture.lines.map((line) => ({ ...line, balance: null })),
          closingBalance: null,
        },
        {
          department: { id: 'd-ktoan', code: 'KT', name: 'Phòng Kế toán' },
          project: { id: 'pj-ocean', code: 'DA001', name: 'Ocean Park' },
          expenseItem: { id: 'ei-office', code: 'CP010', name: 'Chi phí văn phòng' },
        },
      ),
    );
    renderButton({ kind: 'sub' });
    const table = await pressPrint();

    const rows = rowsOf(table);
    expect(rows[0]?.at(-1)).toBe('Có');
    expect(rows).toHaveLength(5);
    expect(rows.at(-1)).toEqual(['', '', 'Cộng phát sinh', '', '25.000.000', '35.200.000']);
    expect(
      screen.getByText(
        /phòng ban KT Phòng Kế toán, dự án DA001 Ocean Park, hạng mục chi phí CP010 Chi phí văn phòng$/,
      ),
    ).toBeInTheDocument();
  });

  it('prints an account without a movement, with the columns of its foreign currency (3a)', async () => {
    answerWith(makeAccountLedgerPrint(emptyAccountLedgerFixture));
    renderButton();
    const table = await pressPrint();

    const rows = rowsOf(table);
    expect(rows[0]?.slice(4, 7)).toEqual(['Loại tiền', 'Số tiền nguyên tệ', 'Tỷ giá']);
    expect(rows.slice(1).map((row) => [row[2], row.at(-1)])).toEqual([
      ['Số dư đầu kỳ', '300.000.000 Nợ'],
      ['Không có phát sinh trong kỳ', ''],
      ['Cộng phát sinh', ''],
      ['Số dư cuối kỳ', '300.000.000 Nợ'],
    ]);
  });

  it('names the balances of days inside a period by their day (design 4.7, D3)', async () => {
    answerWith(makeAccountLedgerPrint(midPeriodAccountLedgerFixture));
    renderButton();
    const table = await pressPrint();

    const rows = rowsOf(table);
    expect([rows[1]?.[2], rows.at(-1)?.[2]]).toEqual([
      'Số dư đến hết 09/01/2027',
      'Số dư đến hết 24/01/2027',
    ]);
  });

  it('hides on paper the pay hidden from the reader (QT-59 d)', async () => {
    answerWith(makeAccountLedgerPrint(maskedPayrollLedgerFixture));
    renderButton();
    const table = await pressPrint();

    expect(rowsOf(table)[2]?.[2]).toBe('Nhân viên (đã ẩn)');
  });

  it('says above its lines that the hidden pay of every employee is among them (QT-59 d)', async () => {
    const everyone = { ...maskedPayrollLedgerFixture, includesHiddenPay: true };
    answerWith(makeAccountLedgerPrint(everyone, { employee: AN }));
    renderButton({ kind: 'sub', request: { ...PAYABLES, employeeId: AN.id } });
    await pressPrint();

    const notice = screen.getByText('Gồm dòng lương đã ẩn của mọi nhân viên');
    expect(notice.nextElementSibling).toHaveTextContent('Kỳ chưa khóa, số liệu còn thay đổi');
  });

  it('says what to narrow when the ledger has too many lines to print', async () => {
    server.use(
      http.post('*/ledger/accounts/:accountId/prints', () =>
        HttpResponse.json({ code: EApiErrorCode.LedgerRangeTooWide }, { status: 422 }),
      ),
    );
    renderButton();
    await userEvent.click(await screen.findByRole('button', { name: 'In' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sổ của khoảng ngày này có hơn 2.000 dòng. Hãy thu hẹp khoảng ngày.',
    );
    expect(window.print).not.toHaveBeenCalled();
  });

  it('waits for an account to print', async () => {
    renderButton({ request: null });

    expect(await screen.findByRole('button', { name: 'In' })).toBeDisabled();
  });
});
