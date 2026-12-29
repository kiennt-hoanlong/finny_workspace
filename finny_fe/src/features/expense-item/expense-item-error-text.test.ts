import { EApiErrorCode, EExpenseItemMissing } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError } from '@/lib';
import { WRITE_ERROR_CASES } from '@/test-utils';

import { getExpenseItemErrorText } from './expense-item-error-text';

const i18n = createI18n('vi');

const context = {
  t: i18n.getFixedT('vi', 'expenseItem'),
  tAccount: i18n.getFixedT('vi', 'account'),
  tCommon: i18n.getFixedT('vi', 'common'),
  companyName: 'Hoàn Long',
  isAdministrator: false,
};

const refusal = (code: EApiErrorCode, mentions: string[] = [], status = 409) =>
  new ApiError(status, 'English', { code, mentions });

const textOf = (code: EApiErrorCode, mentions: string[] = []) =>
  getExpenseItemErrorText(refusal(code, mentions), context);

describe('getExpenseItemErrorText (4.8, 4.9 luồng ngoại lệ)', () => {
  it('R10 5b1 names the item that has the name', () => {
    expect(textOf(EApiErrorCode.ExpenseItemNameTaken, ['VP-THUE', 'Thuê văn phòng'])).toBe(
      'Đã có hạng mục VP-THUE Thuê văn phòng. Hãy dùng lại hạng mục này',
    );
  });

  it('R12 5b1 says the item is stopped', () => {
    expect(textOf(EApiErrorCode.ExpenseItemNameTakenInactive, ['VP-THUE', 'Thuê văn phòng'])).toBe(
      'Đã có hạng mục VP-THUE Thuê văn phòng, đang ngừng dùng. Hãy dùng lại hạng mục này',
    );
  });

  it('R26 2a names every missing part, joined by commas', () => {
    expect(
      textOf(EApiErrorCode.ExpenseItemActivationIncomplete, [
        'VP-THUE',
        EExpenseItemMissing.LegalBasis,
        EExpenseItemMissing.RequiredDocument,
      ]),
    ).toBe(
      'Chưa kích hoạt được hạng mục VP-THUE. Còn thiếu căn cứ pháp lý, hồ sơ bắt buộc. Hãy bổ sung rồi kích hoạt lại',
    );
  });

  it('R61, R62 2a names the reason an item not deductible lacks', () => {
    expect(
      textOf(EApiErrorCode.ExpenseItemActivationIncomplete, [
        'VP-KHONGHD',
        EExpenseItemMissing.NonDeductibleReason,
      ]),
    ).toBe(
      'Chưa kích hoạt được hạng mục VP-KHONGHD. Còn thiếu lý do không được trừ. Hãy bổ sung rồi kích hoạt lại',
    );
    expect(
      textOf(EApiErrorCode.ExpenseItemActivationIncomplete, [
        'VP-KHONGHD2',
        EExpenseItemMissing.LegalBasis,
        EExpenseItemMissing.NonDeductibleReason,
      ]),
    ).toBe(
      'Chưa kích hoạt được hạng mục VP-KHONGHD2. Còn thiếu căn cứ pháp lý, lý do không được trừ. Hãy bổ sung rồi kích hoạt lại',
    );
  });

  it('R63 3a names it too', () => {
    expect(
      textOf(EApiErrorCode.ExpenseItemReactivationIncomplete, [
        'VP-KHONGHD',
        EExpenseItemMissing.NonDeductibleReason,
      ]),
    ).toBe(
      'Chưa dùng lại được hạng mục VP-KHONGHD. Còn thiếu lý do không được trừ. Hãy bổ sung rồi bấm Dùng lại',
    );
  });

  it('R39 3a names what is missing to use it again', () => {
    expect(
      textOf(EApiErrorCode.ExpenseItemReactivationIncomplete, [
        'VP-THUE',
        EExpenseItemMissing.RequiredDocument,
      ]),
    ).toBe(
      'Chưa dùng lại được hạng mục VP-THUE. Còn thiếu hồ sơ bắt buộc. Hãy bổ sung rồi bấm Dùng lại',
    );
  });

  it('R43 2b counts the items of the group', () => {
    expect(textOf(EApiErrorCode.ExpenseItemGroupHasItems, ['VP', '3'])).toBe(
      'Nhóm VP còn 3 hạng mục nên không xóa được. Hãy xóa các hạng mục trong nhóm trước, hoặc ngừng dùng nhóm này',
    );
  });

  it.each([
    [
      'R23 5e',
      EApiErrorCode.ExpenseItemAccountNotForNature,
      'Hạng mục bán hàng, quản lý không dùng tài khoản 154, 632. Hãy chọn tài khoản khác',
    ],
    [
      'R22 1a',
      EApiErrorCode.ExpenseItemActiveIncomplete,
      'Hạng mục đang dùng phải có đủ căn cứ pháp lý, điều kiện để chi phí được trừ và hồ sơ bắt buộc. Hãy nhập đủ ba mục này',
    ],
    [
      'R20, R21 1a',
      EApiErrorCode.ExpenseItemActiveNotDeductibleIncomplete,
      'Hạng mục không được trừ đang dùng phải có đủ căn cứ pháp lý và lý do không được trừ. Hãy nhập đủ hai mục này',
    ],
  ])('%s in the words of the spec', (_case, code, text) => {
    expect(textOf(code, [])).toBe(text);
  });

  it('R38 1a counts the active items of the group', () => {
    expect(textOf(EApiErrorCode.ExpenseItemGroupHasActiveItems, ['VP', '2'])).toBe(
      'Nhóm VP còn 2 hạng mục đang dùng. Hãy ngừng dùng các hạng mục này trước',
    );
  });

  it('R28 2b names the group', () => {
    expect(textOf(EApiErrorCode.ExpenseItemParentNotActive, ['KD'])).toBe(
      'Nhóm KD chưa Đang dùng. Hãy kích hoạt nhóm cha trước',
    );
  });

  it('C3 names the stopped account', () => {
    expect(textOf(EApiErrorCode.ExpenseItemAccountInactive, ['6427'])).toBe(
      'Tài khoản 6427 đang ngừng dùng nên không chọn được. Hãy chọn tài khoản khác',
    );
  });

  it('R04 5b names the code (MSG-CHUNG-24)', () => {
    expect(textOf(EApiErrorCode.ExpenseItemCodeTaken, ['VP-THUE'])).toBe(
      'Mã hạng mục VP-THUE đã có. Hãy nhập mã hạng mục khác',
    );
  });

  it('R44, R46, R60 2c names the group Finny loads', () => {
    expect(textOf(EApiErrorCode.ExpenseItemSystemGroupLocked, ['Chi phí nhân sự'])).toBe(
      'Hạng mục Chi phí nhân sự do hệ thống quản lý nên không đổi mã, không xóa được. Hãy chọn hạng mục khác',
    );
  });

  it('E25 MSG-CHUNG-03 tells the caller they saved it in another tab', () => {
    expect(
      textOf(EApiErrorCode.ExpenseItemChangedByYou, ['VP-DIEN', '2027-01-12T03:05:00.000Z']),
    ).toBe(
      'Bạn vừa đổi hạng mục VP-DIEN ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it.each([
    [
      'CHIEF_ACCOUNTANT',
      'Hạng mục VP-DIEN đã được Nguyễn Văn A, Kế toán trưởng, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    ],
    ['', 'Hạng mục VP-DIEN đã được Nguyễn Văn A xóa lúc 10:05 12/01/2027. Hãy tải lại trang'],
  ])('E26 MSG-CHUNG-10 names who deleted it (role: "%s")', (role, sentence) => {
    expect(
      textOf(EApiErrorCode.ExpenseItemRemoved, [
        'VP-DIEN',
        'Nguyễn Văn A',
        role,
        '2027-01-12T03:05:00.000Z',
      ]),
    ).toBe(sentence);
  });

  it('R45, R73 2c', () => {
    expect(textOf(EApiErrorCode.ExpenseItemProjectCostLocked)).toBe(
      'Hạng mục Chi phí cho dự án do hệ thống quản lý nên không sửa, không xóa được. Hãy chọn hạng mục khác',
    );
  });

  it('R74 1c the project cost item is not put out of use', () => {
    expect(textOf(EApiErrorCode.ExpenseItemProjectCostCannotDeactivate)).toBe(
      'Hạng mục Chi phí cho dự án do hệ thống quản lý nên không ngừng dùng được. Hãy chọn hạng mục khác',
    );
  });

  it('E20 names who saved the item and when', () => {
    expect(
      textOf(EApiErrorCode.ExpenseItemChanged, [
        'VP-DIEN',
        'Nguyễn Văn A',
        'CHIEF_ACCOUNTANT',
        '2027-01-12T03:05:00.000Z',
      ]),
    ).toBe(
      'Hạng mục VP-DIEN đã được Nguyễn Văn A, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('E20 leaves the role out when the person holds none there', () => {
    expect(
      textOf(EApiErrorCode.ExpenseItemChanged, [
        'VP-DIEN',
        'Nguyễn Văn A',
        '',
        '2027-01-12T03:05:00.000Z',
      ]),
    ).toBe(
      'Hạng mục VP-DIEN đã được Nguyễn Văn A đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('R51 a missing permission uses the common sentence of FIN-02', () => {
    expect(
      getExpenseItemErrorText(refusal(EApiErrorCode.PermissionDenied, [], 403), {
        t: i18n.getFixedT('vi', 'expenseItem'),
        tAccount: i18n.getFixedT('vi', 'account'),
        tCommon: i18n.getFixedT('vi', 'common'),
        companyName: 'Hoàn Long',
        isAdministrator: false,
      }),
    ).toBe('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên');
  });

  it.each(WRITE_ERROR_CASES)('says %s', (_, error, sentence) => {
    expect(getExpenseItemErrorText(error, context)).toBe(sentence);
  });
});
