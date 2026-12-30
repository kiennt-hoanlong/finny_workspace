import { EApiErrorCode, EPartnerRole, EPartnerRoleHold } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError } from '@/lib';

import {
  findRoleInUseText,
  formatDeactivationWarning,
  formatPartnerBalanceLabel,
  formatPartnerBalanceValue,
} from './balance-format';

import type { ICodedRef, IPartnerCompanyBalance, IPartnerRoleHold } from '@finny/shared';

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

describe('findRoleInUseText (UC 4.2 S3c)', () => {
  const { Customer, Supplier } = EPartnerRole;
  const { Balance, Advance, Open, Elsewhere } = EPartnerRoleHold;
  const refuse = (details: unknown, code: EApiErrorCode = EApiErrorCode.PartnerRoleInUse) =>
    new ApiError(409, '', { code, details });
  const heldAt = (
    companyName: string | null,
    role: EPartnerRole,
    code: EPartnerRoleHold,
    amount: number | null = null,
  ): IPartnerRoleHold => ({ code, role, companyName, amount });

  it.each<[string, IPartnerRoleHold]>([
    [
      'Đối tác còn số dư phải thu tại Mindra: 12.000.000 đ nên không bỏ được tư cách Khách hàng. Hãy xử lý hết trước',
      heldAt('Mindra', Customer, Balance, 12_000_000),
    ],
    [
      'Đối tác còn tiền khách trả trước tại Mindra: 5.000.000 đ nên không bỏ được tư cách Khách hàng. Hãy xử lý hết trước',
      heldAt('Mindra', Customer, Advance, 5_000_000),
    ],
    [
      'Đối tác còn số dư hoặc chứng từ phải thu tại Mindra nên không bỏ được tư cách Khách hàng. Hãy xử lý hết trước',
      heldAt('Mindra', Customer, Open),
    ],
    [
      'Đối tác còn số dư hoặc chứng từ phải thu ở pháp nhân khác trong nhóm nên không bỏ được tư cách Khách hàng. Hãy nhờ kế toán của pháp nhân đó xử lý hết trước',
      heldAt(null, Customer, Elsewhere),
    ],
    [
      'Đối tác còn số dư phải trả tại Hoàn Long: 33.000.000 đ nên không bỏ được tư cách Nhà cung cấp. Hãy xử lý hết trước',
      heldAt('Hoàn Long', Supplier, Balance, 33_000_000),
    ],
    [
      'Đối tác còn tiền trả trước cho nhà cung cấp tại Mindra: 5.000.000 đ nên không bỏ được tư cách Nhà cung cấp. Hãy xử lý hết trước',
      heldAt('Mindra', Supplier, Advance, 5_000_000),
    ],
    [
      'Đối tác còn số dư hoặc chứng từ phải trả tại Mindra nên không bỏ được tư cách Nhà cung cấp. Hãy xử lý hết trước',
      heldAt('Mindra', Supplier, Open),
    ],
    [
      'Đối tác còn số dư hoặc chứng từ phải trả ở pháp nhân khác trong nhóm nên không bỏ được tư cách Nhà cung cấp. Hãy nhờ kế toán của pháp nhân đó xử lý hết trước',
      heldAt(null, Supplier, Elsewhere),
    ],
  ])('says word for word: %s', (text, hold) => {
    expect(findRoleInUseText(refuse([hold]), t)).toBe(text);
  });

  it('gives each company its line, in the order of the backend', () => {
    const lines = findRoleInUseText(
      refuse([
        heldAt('Hoàn Long', Customer, Advance, 5_000_000),
        heldAt('Sông Đà', Customer, Open),
        heldAt(null, Customer, Elsewhere),
      ]),
      t,
    )?.split('\n');

    expect(lines).toHaveLength(3);
    expect(lines?.map((line) => /Hoàn Long|Sông Đà|pháp nhân khác/.exec(line)?.[0])).toEqual([
      'Hoàn Long',
      'Sông Đà',
      'pháp nhân khác',
    ]);
  });

  it('leaves any other failure, and one that says nothing it can read, to the common words', () => {
    expect(findRoleInUseText(refuse([], EApiErrorCode.PartnerMerged), t)).toBeNull();
    expect(findRoleInUseText(refuse(undefined), t)).toBeNull();
    expect(findRoleInUseText(refuse([{ code: 'SOMETHING_NEW' }]), t)).toBeNull();
    expect(findRoleInUseText(new Error('offline'), t)).toBeNull();
  });
});
