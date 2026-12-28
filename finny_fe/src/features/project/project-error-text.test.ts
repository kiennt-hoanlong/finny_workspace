import { EApiErrorCode } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';
import { WRITE_ERROR_CASES } from '@/test-utils';

import { getProjectErrorText } from './project-error-text';

const i18n = createI18n('vi');

const context = {
  t: i18n.getFixedT('vi', 'project'),
  tAccount: i18n.getFixedT('vi', 'account'),
  tCommon: i18n.getFixedT('vi', 'common'),
  companyName: 'Mindra',
  isAdministrator: false,
};

const refusal = (code: EApiErrorCode, mentions: string[] = []) =>
  new ApiError(409, 'English', { code, mentions });

const textOf = (code: EApiErrorCode, mentions: string[] = []) =>
  getProjectErrorText(refusal(code, mentions), context);

describe('getProjectErrorText (UC 4.15 luồng ngoại lệ)', () => {
  it.each([
    [
      EApiErrorCode.ProjectCodeTaken,
      ['DA-2027-01'],
      'Mã dự án DA-2027-01 đã có ở Mindra. Hãy nhập mã dự án khác',
    ],
    [
      EApiErrorCode.ProjectClosedNameOnly,
      [],
      'Mục này đã bị khóa hoặc nạp sẵn nên không đổi được. Hãy giữ nguyên',
    ],
    [
      EApiErrorCode.ProjectEndBeforeStart,
      [],
      'Ngày kết thúc không được trước ngày bắt đầu. Hãy sửa ngày kết thúc',
    ],
    [
      EApiErrorCode.ProjectCustomerRequired,
      ['DA-2027-01'],
      'Dự án DA-2027-01 đã có bút toán nên không bỏ trống Khách hàng được. Hãy giữ khách hàng hoặc chọn khách hàng khác',
    ],
    [
      EApiErrorCode.ProjectInUse,
      [],
      'Dự án đã được dùng nên không xóa được. Hãy chuyển dự án sang Đã đóng',
    ],
    [
      EApiErrorCode.ProjectSubItemCodeTaken,
      ['DA-2027-01'],
      'Mã hạng mục con đã tồn tại trong dự án DA-2027-01. Hãy nhập mã khác',
    ],
    [
      EApiErrorCode.ProjectSubItemNameTaken,
      ['Thiết kế giao diện', 'DA-2027-01'],
      'Đã có hạng mục con Thiết kế giao diện trong dự án DA-2027-01. Hãy dùng lại hạng mục con này',
    ],
    [
      EApiErrorCode.ProjectClosed,
      ['DA-2027-01'],
      'Dự án DA-2027-01 đã đóng nên không thêm hạng mục con được. Hãy dùng lại dự án',
    ],
    [
      EApiErrorCode.ProjectInternal,
      ['DA-2027-02'],
      'Dự án DA-2027-02 là dự án nội bộ nên không thêm hạng mục con được. Hãy gắn khách hàng cho dự án trước',
    ],
    [
      EApiErrorCode.ProjectSubItemCostTypeRequired,
      [],
      'Chưa chọn Loại chi phí. Hãy chọn Loại chi phí',
    ],
    [
      EApiErrorCode.ProjectSubItemCostTypeNotItem,
      [],
      'Loại chi phí phải là một hạng mục cấp 2, không phải Chi phí cho dự án hoặc nhóm. Hãy chọn lại',
    ],
    [
      EApiErrorCode.ProjectCodeLocked,
      [],
      'Mục này đã bị khóa hoặc nạp sẵn nên không đổi được. Hãy giữ nguyên',
    ],
    [
      EApiErrorCode.ProjectSubItemCodeLocked,
      [],
      'Mục này đã bị khóa hoặc nạp sẵn nên không đổi được. Hãy giữ nguyên',
    ],
    [
      EApiErrorCode.ProjectSubItemInUse,
      ['LT'],
      'Hạng mục con đã được dùng nên không xóa được. Hãy ngừng dùng hạng mục con này',
    ],
  ])('%s says the sentence of the spec', (code, mentions, text) => {
    expect(textOf(code, mentions)).toBe(text);
  });

  it('1f names the cost type and its status', () => {
    expect(
      textOf(EApiErrorCode.ProjectSubItemCostTypeNotActive, [
        'DV-NGOAI',
        'Dịch vụ thuê ngoài',
        'INACTIVE',
      ]),
    ).toBe(
      'Loại chi phí DV-NGOAI Dịch vụ thuê ngoài đang Ngừng dùng. Hãy chọn loại chi phí đang dùng',
    );
    expect(
      textOf(EApiErrorCode.ProjectSubItemCostTypeNotActive, ['VP-DIEN', 'Điện', 'NOT_ACTIVATED']),
    ).toBe('Loại chi phí VP-DIEN Điện đang Chưa kích hoạt. Hãy chọn loại chi phí đang dùng');
  });

  it('QT-93 e says the new status of a project or a sub item', () => {
    expect(textOf(EApiErrorCode.ProjectStatusChanged, ['DA-2027-03', 'CLOSED'])).toBe(
      'Dự án DA-2027-03 đang ở trạng thái Đã đóng. Hãy tải lại trang để xem trạng thái mới',
    );
    expect(textOf(EApiErrorCode.ProjectSubItemStatusChanged, ['Lập trình', 'INACTIVE'])).toBe(
      'Hạng mục con Lập trình đang ở trạng thái Ngừng dùng. Hãy tải lại trang để xem trạng thái mới',
    );
  });

  it('says a refused customer or manager must be chosen again', () => {
    expect(textOf(EApiErrorCode.ProjectCustomerNotSelectable)).toBe(
      'Khách hàng đã chọn không còn chọn được. Hãy chọn lại',
    );
    expect(textOf(EApiErrorCode.ProjectManagerNotSelectable)).toBe(
      'Người quản lý dự án đã chọn không còn chọn được. Hãy chọn lại',
    );
  });

  it('names the inactive company', () => {
    expect(textOf(EApiErrorCode.CompanyInactive)).toContain('Mindra');
  });

  it('R03 names the empty field of a request sent around the form (3c)', () => {
    expect(textOf(EApiErrorCode.ProjectFieldRequired, ['code'])).toBe(
      'Chưa nhập Mã dự án. Hãy nhập Mã dự án',
    );
    expect(textOf(EApiErrorCode.ProjectFieldRequired, ['name'])).toBe(
      'Chưa nhập Tên dự án. Hãy nhập Tên dự án',
    );
    expect(textOf(EApiErrorCode.ProjectSubItemFieldRequired, ['code'])).toBe(
      'Chưa nhập Mã hạng mục con. Hãy nhập Mã hạng mục con',
    );
    expect(textOf(EApiErrorCode.ProjectSubItemFieldRequired, ['name'])).toBe(
      'Chưa nhập Tên hạng mục con. Hãy nhập Tên hạng mục con',
    );
  });

  it('R07 says which characters a code takes (mục 2.3 dòng 15)', () => {
    expect(textOf(EApiErrorCode.ProjectCodeInvalid)).toBe(
      'Mã dự án chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại',
    );
    expect(textOf(EApiErrorCode.ProjectSubItemCodeInvalid)).toBe(
      'Mã hạng mục con chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại',
    );
  });

  it('R46 asks to open the form again at the company to save in (NFR 9)', () => {
    expect(textOf(EApiErrorCode.WorkingCompanyChanged)).toBe(
      'Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu',
    );
  });

  it('R48 says the data was not saved when Finny cannot be reached (NFR 7)', () => {
    const lost =
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại';
    expect(getProjectErrorText(new NetworkError(), context)).toBe(lost);
    const gateway = new ApiError(502, 'English', { code: EApiErrorCode.UpstreamUnavailable });
    expect(getProjectErrorText(gateway, context)).toBe(lost);
  });

  it.each(WRITE_ERROR_CASES)('says %s', (_, error, sentence) => {
    expect(getProjectErrorText(error, context)).toBe(sentence);
  });
});
