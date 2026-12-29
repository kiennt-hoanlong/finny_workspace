import { createI18n } from '@/i18n';

import {
  formatDeactivationWarning,
  formatPartnerBalanceLabel,
  formatPartnerBalanceValue,
} from './balance-format';

import type { ICodedRef, IPartnerCompanyBalance } from '@finny/shared';

const t = createI18n('vi').getFixedT('vi', 'partner');
const tEn = createI18n('en').getFixedT('en', 'partner');

const hoanLong: ICodedRef = { id: 'c-1', code: 'HL', name: 'Hoàn Long' };
const mindra: ICodedRef = { id: 'c-2', code: 'MDR', name: 'Mindra' };

/** The figures of a company, as an accountant there reads them. */
const openAt = (
  company: ICodedRef,
  { receivable = 0, payable = 0, unpostedVoucherCount = 0 },
): IPartnerCompanyBalance => ({
  company,
  hasBalance: receivable !== 0 || payable !== 0,
  receivable,
  payable,
  unpostedVoucherCount,
});

/** The same line without its figures, as another role there reads it. */
const hiddenAt = (company: ICodedRef, hasBalance: boolean | null): IPartnerCompanyBalance => ({
  company,
  hasBalance,
  receivable: null,
  payable: null,
  unpostedVoucherCount: null,
});

/** The companies where the user holds no role. */
const elsewhere: IPartnerCompanyBalance = {
  company: null,
  hasBalance: null,
  receivable: null,
  payable: null,
  unpostedVoucherCount: null,
};

const ADVICE =
  'Đối tác Ngừng dùng không chọn được trên chứng từ mới. Hãy kiểm tra trước khi ngừng dùng';
const ELSEWHERE_TEXT = 'Đối tác còn công nợ hoặc chứng từ chưa ghi sổ ở pháp nhân khác trong nhóm';

describe('formatDeactivationWarning (UC 4.8 1a)', () => {
  it('warns of nothing when nothing is open', () => {
    expect(formatDeactivationWarning([], t)).toBeNull();
  });

  it('gives an accountant the amount of the side open, in the words of the use case', () => {
    expect(formatDeactivationWarning([openAt(hoanLong, { payable: 44_000_000 })], t)).toBe(
      `Đối tác còn số dư công nợ tại Hoàn Long: phải trả 44.000.000 đ. ${ADVICE}`,
    );
    expect(formatDeactivationWarning([openAt(hoanLong, { receivable: 30_000_000 })], t)).toBe(
      `Đối tác còn số dư công nợ tại Hoàn Long: phải thu 30.000.000 đ. ${ADVICE}`,
    );
  });

  it('gives both sides, never set off against each other', () => {
    expect(
      formatDeactivationWarning(
        [
          openAt(hoanLong, {
            receivable: 30_000_000,
            payable: 54_000_000,
            unpostedVoucherCount: 3,
          }),
        ],
        t,
      ),
    ).toBe(
      `Đối tác còn số dư công nợ tại Hoàn Long: phải thu 30.000.000 đ, phải trả 54.000.000 đ. ${ADVICE}`,
    );
  });

  it('tells a balance from drafts to a role that may not see the figures', () => {
    expect(formatDeactivationWarning([hiddenAt(hoanLong, true)], t)).toBe(
      `Đối tác còn số dư công nợ tại Hoàn Long. ${ADVICE}`,
    );
    expect(formatDeactivationWarning([hiddenAt(hoanLong, false)], t)).toBe(
      `Đối tác còn chứng từ chưa ghi sổ tại Hoàn Long. ${ADVICE}`,
    );
  });

  it('says there are only drafts to an accountant too, without a figure', () => {
    expect(formatDeactivationWarning([openAt(hoanLong, { unpostedVoucherCount: 2 })], t)).toBe(
      `Đối tác còn chứng từ chưa ghi sổ tại Hoàn Long. ${ADVICE}`,
    );
  });

  it('names no company and gives no advice when all of it is at companies the user may not see', () => {
    expect(formatDeactivationWarning([elsewhere], t)).toBe(ELSEWHERE_TEXT);
  });

  it('gives a line to each company, then the advice once', () => {
    expect(
      formatDeactivationWarning(
        [openAt(hoanLong, { payable: 44_000_000 }), hiddenAt(mindra, false), elsewhere],
        t,
      ),
    ).toBe(
      [
        'Đối tác còn số dư công nợ tại Hoàn Long: phải trả 44.000.000 đ.',
        'Đối tác còn chứng từ chưa ghi sổ tại Mindra.',
        `${ELSEWHERE_TEXT}.`,
        ADVICE,
      ].join('\n'),
    );
  });

  it('reads the answer of a backend one release behind, which does not tell balance from drafts', () => {
    const [balance, drafts] = [
      { ...openAt(hoanLong, { payable: 44_000_000 }), hasBalance: null },
      { ...openAt(hoanLong, { unpostedVoucherCount: 1 }), hasBalance: null },
    ];

    expect(formatDeactivationWarning([balance], tEn)).toContain('payable 44.000.000 đ');
    expect(formatDeactivationWarning([drafts], tEn)).toContain('unposted vouchers at Hoàn Long');
    expect(formatDeactivationWarning([hiddenAt(hoanLong, null)], tEn)).toContain(
      'an open balance at Hoàn Long',
    );
  });
});

describe('formatPartnerBalanceLabel', () => {
  it('names the company the balance is at', () => {
    expect(formatPartnerBalanceLabel('Hoàn Long', t)).toBe('Công nợ hiện tại tại Hoàn Long');
  });

  it('names no company for the line of the companies the API does not name', () => {
    expect(formatPartnerBalanceLabel(null, t)).toBe('Công nợ hiện tại');
  });
});

describe('formatPartnerBalanceValue', () => {
  it('gives the amounts open, as design 4.9 writes them', () => {
    expect(formatPartnerBalanceValue(openAt(hoanLong, { payable: 44_000_000 }), t)).toBe(
      'Phải trả 44.000.000 đ',
    );
    expect(
      formatPartnerBalanceValue(
        openAt(hoanLong, { receivable: 15_000_000, payable: 4_000_000, unpostedVoucherCount: 2 }),
        t,
      ),
    ).toBe('Phải thu 15.000.000 đ · Phải trả 4.000.000 đ · 2 chứng từ chưa ghi sổ');
    expect(formatPartnerBalanceValue(openAt(hoanLong, { unpostedVoucherCount: 1 }), tEn)).toBe(
      '1 unposted voucher',
    );
  });

  it('writes a count of vouchers as the other figures of the page, with thousands dots', () => {
    expect(formatPartnerBalanceValue(openAt(hoanLong, { unpostedVoucherCount: 1200 }), t)).toBe(
      '1.200 chứng từ chưa ghi sổ',
    );
  });

  it('says there is nothing open when every figure is 0', () => {
    expect(formatPartnerBalanceValue(openAt(hoanLong, {}), t)).toBe('Không có');
  });

  it('only says what is open where the user may not see the figures (QT-11.1 b, c)', () => {
    expect(formatPartnerBalanceValue(hiddenAt(hoanLong, true), t)).toBe(
      'Đối tác còn số dư công nợ tại Hoàn Long',
    );
    expect(formatPartnerBalanceValue(hiddenAt(hoanLong, false), t)).toBe(
      'Đối tác còn chứng từ chưa ghi sổ tại Hoàn Long',
    );
    expect(formatPartnerBalanceValue(elsewhere, t)).toBe(ELSEWHERE_TEXT);
  });
});
