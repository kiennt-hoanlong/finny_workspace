import { EApiErrorCode } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';
import { WRITE_ERROR_CASES } from '@/test-utils';

import {
  getCashFlowMappingErrorFields,
  getCashFlowMappingErrorText,
} from './cash-flow-mapping-error-text';

const i18n = createI18n('vi');
const context = {
  t: i18n.getFixedT('vi', 'cashFlowMapping'),
  tAccount: i18n.getFixedT('vi', 'account'),
  tCommon: i18n.getFixedT('vi', 'common'),
  companyName: 'Hoàn Long',
  isAdministrator: false,
};
const AT = '2027-01-12T03:05:00.000Z';

const refusal = (code: string, mentions: string[] = [], status = 409): ApiError =>
  new ApiError(status, 'English', { code, mentions });

const textOf = (error: unknown): string => getCashFlowMappingErrorText(error, context);

describe('getCashFlowMappingErrorText (UC 4.19)', () => {
  it.each([
    [
      EApiErrorCode.CashFlowMappingTaken,
      ['OUT', '331', ''],
      'Đã có dòng Tiền ra, tài khoản 331, không có nghiệp vụ mẫu. Hãy sửa dòng đã có',
    ],
    [
      EApiErrorCode.CashFlowMappingTaken,
      ['IN', '515', 'NV051'],
      'Đã có dòng Tiền vào, tài khoản 515, nghiệp vụ mẫu NV051. Hãy sửa dòng đã có',
    ],
    [
      EApiErrorCode.CashFlowMappingAccountPrivate,
      ['64171', 'Hoàn Long'],
      'Tài khoản 64171 là tài khoản riêng của Hoàn Long. Hãy chọn tài khoản dùng chung',
    ],
    [
      EApiErrorCode.CashFlowMappingLineIsTotal,
      ['20'],
      'Chỉ tiêu 20 là dòng tổng. Hãy chọn chỉ tiêu chi tiết',
    ],
    [
      EApiErrorCode.CashFlowMappingLineNotMapped,
      ['60'],
      'Chỉ tiêu 60 không nhận dòng nối. Hãy chọn chỉ tiêu chi tiết',
    ],
    [
      EApiErrorCode.CashFlowMappingEntryMismatch,
      ['NV008', '331'],
      'Nghiệp vụ mẫu NV008 không có dòng tiền đối ứng tài khoản 331. Hãy chọn nghiệp vụ khác hoặc để trống',
    ],
    [
      EApiErrorCode.CashFlowMappingAccountInactive,
      ['1283'],
      'Tài khoản 1283 đã ngừng dùng. Hãy chọn tài khoản đang dùng',
    ],
    [
      EApiErrorCode.CashFlowMappingEntryInactive,
      ['NV060'],
      'Nghiệp vụ mẫu NV060 đã ngừng dùng. Hãy chọn nghiệp vụ mẫu đang dùng',
    ],
    [
      EApiErrorCode.CashFlowMappingLocked,
      [],
      'Mục này đã bị khóa hoặc nạp sẵn nên không đổi được. Hãy giữ nguyên',
    ],
    [
      EApiErrorCode.CashFlowMappingSeeded,
      [],
      'Dòng nạp sẵn không xóa được. Hãy sửa chỉ tiêu của dòng',
    ],
    [
      EApiErrorCode.WorkingCompanyChanged,
      [],
      'Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu',
    ],
  ])('%s %j', (code, mentions, sentence) => {
    expect(textOf(refusal(code, mentions))).toBe(sentence);
  });

  it('E39 names the row, who changed it, their role and when (MSG-CHUNG-02)', () => {
    const mentions = ['OUT', '331', '', 'Trần Thị B', 'ACCOUNTANT', AT];
    expect(textOf(refusal(EApiErrorCode.CashFlowMappingChanged, mentions))).toBe(
      'Dòng nối Tiền ra, 331 đã được Trần Thị B, Kế toán, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
    const noRole = ['OUT', '331', 'NV060', 'Trần Thị B', '', AT];
    expect(textOf(refusal(EApiErrorCode.CashFlowMappingChanged, noRole))).toBe(
      'Dòng nối Tiền ra, 331, NV060 đã được Trần Thị B đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('E40 says the user changed it in another tab (MSG-CHUNG-03)', () => {
    expect(textOf(refusal(EApiErrorCode.CashFlowMappingChangedByYou, ['OUT', '331', '', AT]))).toBe(
      'Bạn vừa đổi dòng nối Tiền ra, 331 ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('E41, R52 says who deleted the row (MSG-CHUNG-10), or asks to reload', () => {
    const mentions = ['OUT', '331', 'NV060', 'Trần Thị B', '', AT];
    expect(textOf(refusal(EApiErrorCode.CashFlowMappingRemoved, mentions, 404))).toBe(
      'Dòng nối Tiền ra, 331, NV060 đã được Trần Thị B xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
    expect(textOf(refusal(EApiErrorCode.CashFlowMappingRemoved, [], 404))).toBe(
      context.tCommon('error.changedSinceRead'),
    );
  });

  it('R45 says the sentence of the first empty field', () => {
    const empty = refusal(EApiErrorCode.CashFlowMappingFieldRequired, ['direction', 'indicatorId']);
    expect(textOf(empty)).toBe('Chưa chọn chiều. Hãy chọn Tiền vào hoặc Tiền ra');
    expect(getCashFlowMappingErrorFields(empty)).toEqual(['direction', 'indicatorId']);
  });

  it('R31 says the data was not saved when Finny cannot be reached (MSG-CHUNG-34)', () => {
    const lost =
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại';
    expect(textOf(new NetworkError())).toBe(lost);
    expect(textOf(refusal(EApiErrorCode.UpstreamUnavailable, [], 502))).toBe(lost);
  });

  it('R29 has the administrator role read its own sentence', () => {
    const denied = refusal(EApiErrorCode.PermissionDenied, [], 403);
    expect(getCashFlowMappingErrorText(denied, { ...context, isAdministrator: true })).toBe(
      context.tAccount('error.administrator'),
    );
    expect(textOf(denied)).toBe(context.tAccount('error.forbidden'));
  });

  it.each(WRITE_ERROR_CASES)('says %s', (_, error, sentence) => {
    expect(textOf(error)).toBe(sentence);
  });
});

describe('getCashFlowMappingErrorFields', () => {
  it.each([
    [EApiErrorCode.CashFlowMappingAccountPrivate, ['contraAccountId']],
    [EApiErrorCode.CashFlowMappingLineIsTotal, ['indicatorId']],
    [EApiErrorCode.CashFlowMappingEntryMismatch, ['sampleEntryId']],
    [EApiErrorCode.CashFlowMappingTaken, []],
  ])('marks the field of %s', (code, fields) => {
    expect(getCashFlowMappingErrorFields(refusal(code))).toEqual(fields);
  });
});
