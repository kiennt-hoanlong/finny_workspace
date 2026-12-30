import { EExchangeRateType, EJournalEntryOrigin, IJournalEntryLine } from '@finny/shared';
import { maskEntryLines } from './journal-entry.view';

const WAGES = { id: 'acc-3342', code: '3342', name: 'Phải trả người lao động, USD' };
const BANK = { id: 'acc-1122', code: '1122', name: 'Tiền gửi ngoại tệ' };

/** A line in dollars, with everything the box of its rate keeps. */
const lineOf = (
  lineNo: number,
  over: Pick<IJournalEntryLine, 'account' | 'debit' | 'credit' | 'foreignAmount'>,
): IJournalEntryLine => ({
  id: `line-${lineNo}`,
  lineNo,
  pairNo: null,
  partner: null,
  employee: null,
  department: null,
  expenseItem: null,
  project: null,
  projectItem: null,
  fundSource: null,
  dueDate: null,
  lineExchangeRate: '25000.0000',
  rateType: EExchangeRateType.Actual,
  suggestedBookRate: '24900.0000',
  rateOverrideReason: 'Theo giấy báo của chị Hoa',
  description: `Dòng ${lineNo}`,
  isDeductible: null,
  contraAccountText: '',
  roundingAdjusted: false,
  payrollMasked: false,
  ...over,
});

describe('maskEntryLines (QT-59 d)', () => {
  const entry = { id: 'bt-1', origin: EJournalEntryOrigin.Manual, payrollSourceMonth: null };
  const ofHoa = lineOf(1, {
    account: WAGES,
    debit: 25_000_000,
    credit: 0,
    foreignAmount: '1000.00',
  });
  const ofBinh = lineOf(2, {
    account: WAGES,
    debit: 50_000_000,
    credit: 0,
    foreignAmount: '2000.00',
  });
  const paid = lineOf(3, {
    account: BANK,
    debit: 0,
    credit: 75_000_000,
    foreignAmount: '3000.00',
  });

  it('gives the total of the pay lines no foreign amount and no rate, which are of the first one', () => {
    const lines = maskEntryLines(entry, [ofHoa, ofBinh, paid], { canSeePayroll: false });

    expect(lines).toEqual([
      {
        ...ofHoa,
        debit: 75_000_000,
        foreignAmount: null,
        lineExchangeRate: null,
        rateType: null,
        suggestedBookRate: null,
        rateOverrideReason: null,
        description: null,
        payrollMasked: true,
      },
      paid,
    ]);
  });

  it('leaves every line as it is for who sees pay', () => {
    const lines = [ofHoa, ofBinh, paid];

    expect(maskEntryLines(entry, lines, { canSeePayroll: true })).toEqual(lines);
  });
});
