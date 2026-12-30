import { EAccountCatalogue, EApiErrorCode } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError } from '@/lib';
import { WRITE_ERROR_CASES } from '@/test-utils';

import { getAccountErrorText } from './account-error-text';

import type { IAccountCatalogueUse } from '@finny/shared';

const { CashSource, ExpenseItem, SampleEntry } = EAccountCatalogue;

const i18n = createI18n('vi');
const t = i18n.getFixedT('vi', 'account');
const tCommon = i18n.getFixedT('vi', 'common');

const refusal = (status: number, code: string, mentions: string[] = []): ApiError =>
  new ApiError(status, 'English', { code, mentions });

const use = (code: EAccountCatalogue, count: number, ...codes: string[]): IAccountCatalogueUse => ({
  code,
  count,
  entries: codes.map((entry) => ({ code: entry, name: `Tên ${entry}` })),
});

const textOf = (error: unknown, isAdministrator = false): string =>
  getAccountErrorText(error, { t, tCommon, companyName: 'Mindra', isAdministrator });

describe('getAccountErrorText', () => {
  it('R09b: 4b1 names the code and the company, word for word', () => {
    expect(
      textOf(refusal(409, EApiErrorCode.AccountCodeOwnedByCompany, ['13881', 'Hoàn Long'])),
    ).toBe('Số hiệu 13881 đang là tài khoản riêng của Hoàn Long. Hãy nhập số hiệu khác');
  });

  it('US-04 R66: a regulation the account cannot rest on', () => {
    expect(textOf(refusal(400, EApiErrorCode.AccountUnlockRegulationInvalid))).toBe(
      'Quy chế này không làm căn cứ được cho tài khoản. Hãy chọn quy chế của pháp nhân sở hữu tài khoản, của Hoàn Long với tài khoản dùng chung',
    );
  });

  it('R27: 4b names the code and never a company (MSG-CHUNG-24)', () => {
    expect(textOf(refusal(409, EApiErrorCode.AccountCodeTaken, ['11211']))).toBe(
      'Số hiệu tài khoản 11211 đã có. Hãy nhập số hiệu tài khoản khác',
    );
  });

  it('R10, R11: 4f and 4g name the parent', () => {
    expect(textOf(refusal(409, EApiErrorCode.AccountCodePrefixMismatch, ['6417']))).toBe(
      'Số hiệu tài khoản con phải bắt đầu bằng 6417. Hãy nhập lại',
    );
    expect(textOf(refusal(409, EApiErrorCode.AccountSharedUnderOwn, ['13881', 'Hoàn Long']))).toBe(
      'Tài khoản dùng chung không nằm dưới tài khoản riêng 13881 của Hoàn Long. Hãy chọn tài khoản cấp trên dùng chung',
    );
  });

  it.each([
    [
      'H89 one entry is named',
      [use(SampleEntry, 1, 'NV005')],
      'nghiệp vụ mẫu NV005. Hãy đổi tài khoản hoặc ngừng dùng các mục đó trước',
    ],
    [
      'US-06 R54 one item is named',
      [use(ExpenseItem, 1, 'VP-THUE')],
      'hạng mục chi phí VP-THUE. Hãy đổi tài khoản hoặc ngừng dùng các mục đó trước',
    ],
    [
      'H87 several are counted by kind',
      [use(SampleEntry, 1, 'NV005'), use(CashSource, 1, 'VCB-HL')],
      '1 nghiệp vụ mẫu, 1 nguồn tiền. Hãy đổi tài khoản hoặc ngừng dùng các mục đó trước',
    ],
    [
      'E76 several of one kind are counted too',
      [use(ExpenseItem, 2, 'VP-THUE', 'VP-DIEN')],
      '2 hạng mục chi phí. Hãy đổi tài khoản hoặc ngừng dùng các mục đó trước',
    ],
    [
      'US-03 R80 one cash source is named, and is only stopped',
      [use(CashSource, 1, 'VCB-HL')],
      'nguồn tiền VCB-HL. Hãy ngừng dùng các nguồn tiền đó trước',
    ],
    [
      'US-03 R81 cash sources the viewer may not see are counted',
      [use(CashSource, 2)],
      '2 nguồn tiền. Hãy ngừng dùng các nguồn tiền đó trước',
    ],
  ])('1c BA-Q-094 %s', (_case, details, rest) => {
    const error = new ApiError(409, 'English', {
      code: EApiErrorCode.AccountUsedByCatalogues,
      mentions: ['1121'],
      details,
    });

    expect(textOf(error)).toBe(`Tài khoản 1121 đang được dùng ở ${rest}`);
  });

  it('FIN-02 US-09 H20: 1c names the default account rows, a blank voucher type as any type', () => {
    expect(
      textOf(
        refusal(409, EApiErrorCode.AccountUsedByDefaultAccount, [
          '1111',
          'Phiếu chi|CASH',
          '|INPUT_VAT',
        ]),
      ),
    ).toBe(
      'Tài khoản 1111 đang được dùng ở tài khoản ngầm định Phiếu chi, Tiền; Mọi loại chứng từ, Thuế giá trị gia tăng đầu vào. Hãy đổi tài khoản hoặc ngừng dùng các mục đó trước',
    );
  });

  it('FIN-02 US-09 E24: 1c only counts the default account rows the viewer may not see', () => {
    expect(textOf(refusal(409, EApiErrorCode.AccountUsedByDefaultAccount, ['331', '1']))).toBe(
      'Tài khoản 331 đang được dùng ở 1 tài khoản ngầm định. Hãy đổi tài khoản hoặc ngừng dùng các mục đó trước',
    );
  });

  it('FIN-02 R51d: a source waiting for the CEO holds the account (issue #25 câu 9)', () => {
    expect(
      textOf(refusal(409, EApiErrorCode.AccountUsedByPendingCashSource, ['1121', 'VCB-HL'])),
    ).toBe(
      'Tài khoản 1121 đang gắn với nguồn tiền VCB-HL đang chờ Tổng giám đốc xác nhận. Hãy chờ Tổng giám đốc quyết định hoặc nhờ người đề nghị rút đề nghị',
    );
  });

  it('R19: a child under an inactive parent names the parent, as 2a does (issue #7 câu 5)', () => {
    expect(textOf(refusal(409, EApiErrorCode.AccountParentNotActive, ['6417']))).toBe(
      'Tài khoản cấp trên 6417 đang Ngừng dùng. Hãy dùng lại tài khoản cấp trên trước',
    );
  });

  it('R20, R21: someone did it first, the common sentence of Finny (issue #7 câu 6)', () => {
    expect(textOf(refusal(409, EApiErrorCode.AccountStatusChanged))).toBe(
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    );
  });

  it('R16: 3c names the company', () => {
    expect(textOf(refusal(403, EApiErrorCode.AccountPolicyChangeDenied, ['Hoàn Long']))).toBe(
      'Bạn không có quyền đổi chính sách kế toán tại Hoàn Long. Hãy liên hệ quản trị viên',
    );
  });

  it('R12: an inactive company is read only', () => {
    expect(textOf(refusal(403, EApiErrorCode.CompanyInactive))).toBe(
      'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
    );
  });

  it('R01, R02: a refusal, with the sentence of the administrator role for one', () => {
    expect(textOf(refusal(403, EApiErrorCode.PermissionDenied))).toBe(
      'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    );
    expect(textOf(refusal(403, EApiErrorCode.PermissionDenied), true)).toBe(
      'Vai trò Quản trị không xem, không sửa số liệu kế toán. Hãy nhờ Kế toán trưởng nếu cần số liệu',
    );
  });

  describe('US-01: changed or deleted since the form was opened (FIN-02 mục 2.3 dòng 6)', () => {
    /** 11:00 on 12/01/2027 in Vietnam. */
    const AT = '2027-01-12T04:00:00.000Z';
    const { AccountChanged, AccountChangedByYou, AccountRemoved } = EApiErrorCode;

    it.each([
      [
        'H73 MSG-CHUNG-02',
        AccountChanged,
        ['6417', 'Trần Thị B', 'CHIEF_ACCOUNTANT', AT],
        'Tài khoản 6417 đã được Trần Thị B, Kế toán trưởng, đổi lúc 11:00 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      ],
      [
        'E56 MSG-CHUNG-02 without a role',
        AccountChanged,
        ['6417', 'Trần Thị B', '', AT],
        'Tài khoản 6417 đã được Trần Thị B đổi lúc 11:00 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      ],
      [
        'H74 MSG-CHUNG-03',
        AccountChangedByYou,
        ['6417', AT],
        'Bạn vừa đổi tài khoản 6417 ở thẻ trình duyệt khác lúc 11:00 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      ],
      [
        'H76 MSG-CHUNG-10',
        AccountRemoved,
        ['64171', 'Trần Thị B', 'CHIEF_ACCOUNTANT', AT],
        'Tài khoản 64171 đã được Trần Thị B, Kế toán trưởng, xóa lúc 11:00 12/01/2027. Hãy tải lại trang',
      ],
      [
        'H76 MSG-CHUNG-10 without a role',
        AccountRemoved,
        ['64171', 'Trần Thị B', '', AT],
        'Tài khoản 64171 đã được Trần Thị B xóa lúc 11:00 12/01/2027. Hãy tải lại trang',
      ],
      [
        'E58 changed by the system',
        AccountChanged,
        ['1281', '', '', AT],
        'Dữ liệu đã được người khác thay đổi. Hãy tải lại trang',
      ],
    ])('%s', (_case, code, mentions, sentence) => {
      expect(textOf(refusal(409, code, mentions))).toBe(sentence);
    });
  });

  it.each(WRITE_ERROR_CASES)('says %s', (_, error, sentence) => {
    expect(textOf(error)).toBe(sentence);
  });
});
