import { EApiErrorCode, ECatalogStatus } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';
import { WRITE_ERROR_CASES } from '@/test-utils';

import { getSampleEntryErrorField, getSampleEntryErrorText } from './sample-entry-error-text';

const i18n = createI18n('vi');

const refusal = (code: EApiErrorCode, mentions: string[] = [], status = 409) =>
  new ApiError(status, 'English', { code, mentions });

const context = {
  t: i18n.getFixedT('vi', 'sampleEntry'),
  tAccount: i18n.getFixedT('vi', 'account'),
  tCommon: i18n.getFixedT('vi', 'common'),
  companyName: 'Hoàn Long',
  isAdministrator: false,
};

const textOf = (code: EApiErrorCode, mentions: string[] = []) =>
  getSampleEntryErrorText(refusal(code, mentions), context);

describe('getSampleEntryErrorText (4.11 luồng ngoại lệ, word for word)', () => {
  it.each([
    [
      EApiErrorCode.SampleEntryCodeTaken,
      ['NV104'],
      'Mã nghiệp vụ NV104 đã có. Hãy nhập mã nghiệp vụ khác',
    ],
    [
      EApiErrorCode.SampleEntryCodeReserved,
      ['NV060'],
      'Mã NV060 nằm trong dải dành cho nghiệp vụ nạp sẵn. Hãy nhập mã từ NV104 trở đi',
    ],
    [
      EApiErrorCode.SampleEntryCodeLocked,
      [],
      'Mục này đã bị khóa hoặc nạp sẵn nên không đổi được. Hãy giữ nguyên',
    ],
    [
      EApiErrorCode.SampleEntryAccountNotAllowed,
      ['112'],
      'Tài khoản 112 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng',
    ],
    [
      EApiErrorCode.SampleEntryCatalogNotActive,
      ['voucherType', 'TU'],
      'Loại chứng từ TU đã ngừng dùng. Hãy chọn loại chứng từ khác',
    ],
    [
      EApiErrorCode.SampleEntryCatalogNotActive,
      ['expenseItem', 'VP-CU'],
      'Hạng mục chi phí VP-CU không ở trạng thái Đang dùng. Hãy chọn hạng mục chi phí đang dùng',
    ],
    [
      EApiErrorCode.SampleEntryNoLines,
      [],
      'Nghiệp vụ mẫu chưa có dòng định khoản. Hãy thêm ít nhất một dòng',
    ],
    [
      EApiErrorCode.SampleEntryLineAccountMissing,
      [],
      'Có dòng thiếu tài khoản Nợ hoặc tài khoản Có. Hãy chọn đủ hai tài khoản',
    ],
    [EApiErrorCode.SampleEntryNameRequired, [], 'Chưa nhập Tên nghiệp vụ. Hãy nhập Tên nghiệp vụ'],
    [EApiErrorCode.SampleEntryLineNoTaken, ['2'], 'Số thứ tự dòng 2 bị trùng. Hãy đổi số thứ tự'],
    [
      EApiErrorCode.SampleEntrySeeded,
      [],
      'Nghiệp vụ nạp sẵn không xóa được. Hãy ngừng dùng nghiệp vụ này',
    ],
    [
      EApiErrorCode.SampleEntryInUse,
      [],
      'Nghiệp vụ mẫu đã được dùng nên không xóa được. Hãy ngừng dùng nghiệp vụ này',
    ],
  ])('%s', (code, mentions, text) => {
    expect(textOf(code, mentions)).toBe(text);
  });

  it('R17 a line number that is not a whole number from 1 (Bảng 4.11b dòng 1)', () => {
    expect(i18n.getFixedT('vi', 'sampleEntry')('error.lineNoInvalid')).toBe(
      'Số thứ tự dòng phải là số nguyên từ 1. Hãy nhập lại',
    );
  });

  it('E08 MSG-CHUNG-02 names who saved the entry and when', () => {
    expect(
      textOf(EApiErrorCode.SampleEntryChanged, [
        'NV060',
        'Nguyễn Văn A',
        'ACCOUNTANT',
        '2027-01-12T03:05:00.000Z',
      ]),
    ).toBe(
      'Nghiệp vụ mẫu NV060 đã được Nguyễn Văn A, Kế toán, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('R27 MSG-CHUNG-10 names who deleted the entry and when', () => {
    expect(
      textOf(EApiErrorCode.SampleEntryRemoved, [
        'NV060',
        'Nguyễn Văn A',
        '',
        '2027-01-12T03:05:00.000Z',
      ]),
    ).toBe('Nghiệp vụ mẫu NV060 đã được Nguyễn Văn A xóa lúc 10:05 12/01/2027. Hãy tải lại trang');
  });

  it('E32 MSG-CHUNG-03 says the user saved the entry in another tab, and when', () => {
    expect(
      textOf(EApiErrorCode.SampleEntryChangedByYou, ['NV060', '2027-01-12T03:05:00.000Z']),
    ).toBe(
      'Bạn vừa đổi nghiệp vụ mẫu NV060 ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('R46 says the data was not saved when Finny cannot be reached (MSG-CHUNG-34)', () => {
    const lost =
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại';
    expect(getSampleEntryErrorText(new NetworkError(), context)).toBe(lost);
    const gateway = new ApiError(502, 'English', { code: EApiErrorCode.UpstreamUnavailable });
    expect(getSampleEntryErrorText(gateway, context)).toBe(lost);
  });

  it('E29 names the company changed in another tab: the form is opened again', () => {
    expect(textOf(EApiErrorCode.WorkingCompanyChanged)).toBe(
      'Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu',
    );
  });

  it('R28 QT-93 e names the status the entry has', () => {
    expect(textOf(EApiErrorCode.SampleEntryStatusChanged, ['NV060', ECatalogStatus.Inactive])).toBe(
      'Nghiệp vụ mẫu NV060 đang ở trạng thái Ngừng dùng. Hãy tải lại trang để xem trạng thái mới',
    );
  });

  it.each(WRITE_ERROR_CASES)('says %s', (_, error, sentence) => {
    expect(getSampleEntryErrorText(error, context)).toBe(sentence);
  });
});

describe('getSampleEntryErrorField', () => {
  it('puts 4a under the code, 4d under the name, 4b, 4c, 4e under the lines', () => {
    expect(getSampleEntryErrorField(refusal(EApiErrorCode.SampleEntryCodeTaken))).toBe('code');
    expect(getSampleEntryErrorField(refusal(EApiErrorCode.SampleEntryCodeReserved))).toBe('code');
    expect(getSampleEntryErrorField(refusal(EApiErrorCode.SampleEntryNameRequired, [], 400))).toBe(
      'name',
    );
    expect(
      getSampleEntryErrorField(refusal(EApiErrorCode.SampleEntryLineNoTaken, ['2'], 400)),
    ).toBe('lines');
    expect(getSampleEntryErrorField(refusal(EApiErrorCode.SampleEntryInUse))).toBeNull();
  });
});
