import {
  EBooksVersion,
  EEntrySide,
  ELedgerPartnerCode,
  EMisaEntryLabel,
  EMisaEntryState,
  IAccountLedger,
  ILedgerRange,
  IPartyBalances,
  ITrialBalance,
} from '@finny/shared';
import readXlsxFile from 'read-excel-file/node';
import writeXlsxFile from 'write-excel-file/node';
import {
  composeLedgerSheet,
  composePartyBalancesSheet,
  composeTrialBalanceSheet,
  ILedgerFileHead,
  ledgerFileNames,
  TLedgerSheet,
} from './ledger-workbook.rules';

const range: ILedgerRange = {
  from: '2027-01-01',
  to: '2027-01-31',
  startsPeriod: true,
  endsPeriod: true,
  isFirstPeriod: false,
  previousRange: { from: '2026-12-01', to: '2026-12-31' },
};
const head: ILedgerFileHead = {
  companyName: '=HYPERLINK("http://x")',
  version: EBooksVersion.Original,
  filters: [{ label: 'Tìm kiếm', value: '+84' }],
  exportedBy: '@Lan',
  exportedAt: new Date('2027-01-26T20:05:00Z'),
};
const ledger: IAccountLedger = {
  account: {
    id: 'a',
    code: '331',
    name: 'Phải trả người bán',
    tracksParty: true,
    tracksForeignCurrency: false,
  },
  party: null,
  fundSource: null,
  range,
  openingBalance: { side: EEntrySide.Credit, amount: 120_000_000 },
  lines: [
    {
      id: 'l1',
      entry: { id: 'e1', entryNumber: 'BT-2027-00001', documentNumber: 'PKT-2027-00001' },
      postingDate: '2027-01-12',
      description: '=1+1',
      contraAccountText: '6427, 133',
      debit: 0,
      credit: 35_200_000,
      balance: { side: EEntrySide.Credit, amount: 155_200_000 },
      partner: null,
      employee: null,
      foreign: null,
      payrollMasked: false,
      misa: null,
    },
  ],
  lineCount: 1,
  totalDebit: 0,
  totalCredit: 35_200_000,
  closingBalance: { side: EEntrySide.Credit, amount: 155_200_000 },
  includesHiddenPay: false,
};
const figures = {
  openingDebit: 0,
  openingCredit: 120,
  periodDebit: 25,
  periodCredit: 35,
  closingDebit: 0,
  closingCredit: 130,
  foreign: null,
};

/** "Sổ cái" and "Sổ chi tiết" as they open. */
const WHOLE = { isNarrowed: false, partnerCode: ELedgerPartnerCode.Current };
const NARROWED = { ...WHOLE, isNarrowed: true };

/** The file as someone who opens it reads it. */
const readBack = async (sheet: TLedgerSheet) => {
  const [first] = await readXlsxFile(await writeXlsxFile([sheet]).toBuffer());
  return first;
};

describe('the ledger as a file', () => {
  it('has the head of QT-38 and the rows of the screen, amounts and days as such', async () => {
    const file = await readBack(composeLedgerSheet(ledger, WHOLE, head));

    expect(file?.sheet).toBe('Sổ 331');
    expect(file?.data).toEqual([
      ['Sổ cái tài khoản 331 · Phải trả người bán', null, null, null, null, null, null],
      ['Pháp nhân', '=HYPERLINK("http://x")', null, null, null, null, null],
      ['Khoảng thời gian', '01/01/2027 đến 31/01/2027', null, null, null, null, null],
      ['Version', 'Version gốc', null, null, null, null, null],
      ['Tìm kiếm', '+84', null, null, null, null, null],
      ['Người xuất', '@Lan', null, null, null, null, null],
      ['Thời điểm xuất', '27/01/2027 03:05', null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [
        'Ngày hạch toán',
        'Số bút toán, số chứng từ',
        'Diễn giải',
        'Tài khoản đối ứng',
        'Nợ',
        'Có',
        'Số dư',
      ],
      [null, null, 'Số dư đầu kỳ', null, null, null, 120_000_000],
      [
        new Date('2027-01-12T00:00:00Z'),
        'BT-2027-00001 · PKT-2027-00001',
        '=1+1',
        '6427, 133',
        null,
        35_200_000,
        155_200_000,
      ],
      [null, null, 'Cộng phát sinh', null, 0, 35_200_000, null],
      [null, null, 'Số dư cuối kỳ', null, null, null, 155_200_000],
    ]);
  });

  it('has no balance when the ledger only has movements (UC 4.7, 4a)', async () => {
    const movements: IAccountLedger = {
      ...ledger,
      openingBalance: null,
      lines: ledger.lines.map((line) => ({ ...line, balance: null })),
      closingBalance: null,
    };

    const file = await readBack(composeLedgerSheet(movements, NARROWED, head));

    expect(file?.data.slice(8)).toEqual([
      ['Ngày hạch toán', 'Số bút toán, số chứng từ', 'Diễn giải', 'Tài khoản đối ứng', 'Nợ', 'Có'],
      [
        new Date('2027-01-12T00:00:00Z'),
        'BT-2027-00001 · PKT-2027-00001',
        '=1+1',
        '6427, 133',
        null,
        35_200_000,
      ],
      [null, null, 'Cộng phát sinh', null, 0, 35_200_000],
    ]);
  });

  it('never writes a formula: whatever is not a number, a day or blank is typed as text', () => {
    const cells = composeLedgerSheet(ledger, NARROWED, head).data.flat();

    cells.forEach((cell) => {
      if (cell !== null) {
        expect(cell).toEqual(expect.objectContaining({ type: expect.any(Function) as unknown }));
      }
    });
  });

  it('writes the side of a balance next to its number', () => {
    const cells = composeLedgerSheet(ledger, NARROWED, head).data.flat();

    expect(cells).toContainEqual({ value: 155_200_000, type: Number, format: '#,##0 "Có"' });
  });

  it('names nobody on a row of hidden pay', async () => {
    const [line] = ledger.lines;
    const masked = { ...line, description: null, payrollMasked: true } as (typeof ledger.lines)[0];

    const file = await readBack(composeLedgerSheet({ ...ledger, lines: [masked] }, WHOLE, head));

    expect(file?.data[10]?.[2]).toBe('Nhân viên (đã ẩn)');
  });

  it('says under its filters when they leave the hidden pay of every employee in', async () => {
    const saysSo = async (includesHiddenPay: boolean) => {
      const file = await readBack(
        composeLedgerSheet({ ...ledger, includesHiddenPay }, NARROWED, head),
      );
      return file?.data.slice(4, 6).map(([first]) => first);
    };

    expect(await saysSo(true)).toEqual(['Tìm kiếm', 'Gồm dòng lương đã ẩn của mọi nhân viên']);
    expect(await saysSo(false)).toEqual(['Tìm kiếm', 'Người xuất']);
  });

  it.each([
    [ELedgerPartnerCode.Current, ['Trả nợ', 'Mua mực in']],
    [ELedgerPartnerCode.Posted, ['KH-03 · Trả nợ', 'Mua mực in']],
  ])('names a partner by the code the screen does: %s', async (partnerCode, expected) => {
    const partner = { id: 'p', code: 'DT00150', name: 'Công ty Sông Hồng' };
    const lines = ledger.lines.flatMap((line) => [
      { ...line, description: 'Trả nợ', partner: { ...partner, postedCode: 'KH-03' } },
      { ...line, description: 'Mua mực in', partner: { ...partner, postedCode: partner.code } },
    ]);

    const view = { ...NARROWED, partnerCode };
    const file = await readBack(composeLedgerSheet({ ...ledger, lines }, view, head));

    const texts = (file?.data ?? []).map((row) => String(row[2]));
    expect(texts.filter((text) => /Trả nợ|Mua mực in/.test(text))).toEqual(expected);
  });

  it('adds the currency, the amount and the rate for an account in a foreign currency', async () => {
    const [line] = ledger.lines;
    const foreign = { currencyCode: 'USD', amount: '2000.50', exchangeRate: '25400.000000' };
    const usd = {
      ...ledger,
      account: { ...ledger.account, tracksForeignCurrency: true },
      lines: [{ ...line, foreign } as (typeof ledger.lines)[0]],
    };

    const file = await readBack(composeLedgerSheet(usd, WHOLE, head));

    expect(file?.data[8]?.slice(4, 7)).toEqual(['Loại tiền', 'Số tiền nguyên tệ', 'Tỷ giá']);
    expect(file?.data[10]?.slice(4)).toEqual([
      'USD',
      2000.5,
      25_400,
      null,
      35_200_000,
      155_200_000,
    ]);
  });

  it('leaves the rate of a foreign amount of 0 empty', async () => {
    const [line] = ledger.lines;
    const foreign = { currencyCode: 'USD', amount: '0.00', exchangeRate: null };
    const usd = {
      ...ledger,
      account: { ...ledger.account, tracksForeignCurrency: true },
      lines: [{ ...line, foreign } as (typeof ledger.lines)[0]],
    };

    const file = await readBack(composeLedgerSheet(usd, WHOLE, head));

    expect(file?.data[10]?.slice(4, 7)).toEqual(['USD', 0, null]);
  });

  it('names the MISA version at its head, and says last how each entry stands there', async () => {
    const [line] = ledger.lines;
    const misa = {
      state: EMisaEntryState.Open,
      labels: [EMisaEntryLabel.Edited, EMisaEntryLabel.LeftOpen],
    };
    const ofMisa = { ...ledger, lines: [{ ...line, misa } as (typeof ledger.lines)[0]] };

    const file = await readBack(
      composeLedgerSheet(ofMisa, WHOLE, { ...head, version: EBooksVersion.Misa }),
    );

    expect(file?.data[3]?.slice(0, 2)).toEqual(['Version', 'Version MISA']);
    // Every row has the two columns: only those of an entry have something to say in them.
    expect(file?.data.slice(8).map((row) => row.slice(7))).toEqual([
      ['Trạng thái', 'Nhãn'],
      [null, null],
      ['Chưa chốt', 'Đã sửa khác version gốc; Để lại, chưa chốt'],
      [null, null],
      [null, null],
    ]);
  });
});

describe('the balance tables as files', () => {
  const trialBalance: ITrialBalance = {
    range,
    rows: [
      {
        account: { id: 'a', code: '331', name: 'Phải trả người bán' },
        parentId: null,
        level: 1,
        tracksParty: true,
        ...figures,
      },
    ],
    total: figures,
  };
  const partyBalances: IPartyBalances = {
    account: ledger.account,
    range: { ...range, to: '2027-02-28' },
    rows: [
      {
        party: { kind: 'PARTNER', id: 'p', code: 'DT00150', name: 'Công ty Sông Hồng' },
        payrollMasked: false,
        ...figures,
      },
      { party: null, payrollMasked: false, ...figures },
      { party: null, payrollMasked: true, ...figures },
    ],
    total: figures,
  };

  it('have the six figures of each row, and the total last', async () => {
    const file = await readBack(composeTrialBalanceSheet(trialBalance, undefined, head));

    expect(file?.data.slice(-3)).toEqual([
      [
        'Tài khoản',
        'Tên tài khoản',
        'Dư Nợ đầu kỳ',
        'Dư Có đầu kỳ',
        'Phát sinh Nợ',
        'Phát sinh Có',
        'Dư Nợ cuối kỳ',
        'Dư Có cuối kỳ',
      ],
      ['331', 'Phải trả người bán', null, 120, 25, 35, null, 130],
      ['Tổng cộng', null, null, 120, 25, 35, null, 130],
    ]);
  });

  it('say who has no name to show', async () => {
    const file = await readBack(composePartyBalancesSheet(partyBalances, undefined, head));

    expect(file?.data.slice(-4).map((row) => row.slice(0, 2))).toEqual([
      ['DT00150', 'Công ty Sông Hồng'],
      [null, 'Không có đối tượng'],
      [null, 'Nhân viên (đã ẩn)'],
      ['Tổng cộng', null],
    ]);
  });

  it('are named as the screen expects', () => {
    expect(ledgerFileNames.ledger(ledger, false)).toBe(
      'Sổ cái 331 (01-01-2027 đến 31-01-2027).xlsx',
    );
    expect(ledgerFileNames.trialBalance(trialBalance)).toBe(
      'Bảng cân đối số phát sinh 01-2027.xlsx',
    );
    expect(ledgerFileNames.partyBalances(partyBalances)).toBe(
      'Số dư theo đối tượng 331 01-2027 đến 02-2027.xlsx',
    );
  });
});
