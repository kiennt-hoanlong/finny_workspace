import {
  EPayrollFileIssueCode,
  EPayrollImportColumn,
  EPayrollImportMarkCode,
  EPayrollImportSkipReason,
} from '@finny/shared';

import { createI18n } from '@/i18n';

import { formatFileIssue, formatImportMark, formatSkipReason } from './file-text';

import type { IPayrollImportSkipReason } from '@finny/shared';

const t = createI18n('vi').getFixedT('vi', 'payrollImport');

describe('formatFileIssue (UC 4.16, 2a)', () => {
  it.each([
    [
      { code: EPayrollFileIssueCode.NotOneSheet },
      'Tệp không phải Excel một trang. Hãy tải mẫu tệp và nhập lại',
    ],
    [
      { code: EPayrollFileIssueCode.ColumnsMissing, params: { columns: ['Thực lĩnh'] } },
      'Tệp thiếu cột Thực lĩnh. Hãy tải mẫu tệp và nhập lại',
    ],
    [
      {
        code: EPayrollFileIssueCode.ColumnsMissing,
        params: { columns: ['Thực lĩnh', 'Phòng ban'] },
      },
      'Tệp thiếu cột Thực lĩnh, Phòng ban. Hãy tải mẫu tệp và nhập lại',
    ],
    [
      { code: EPayrollFileIssueCode.ColumnRepeated, params: { column: 'Lương' } },
      'Tệp có hai cột Lương. Hãy tải mẫu tệp và nhập lại',
    ],
    [
      { code: EPayrollFileIssueCode.TooManyRows, params: { rowCount: 5_001 } },
      'Tệp có 5.001 dòng, tối đa 5.000 dòng. Hãy chia thành nhiều tệp, mỗi tệp một lần nhập',
    ],
    [
      { code: EPayrollFileIssueCode.NoRows },
      'Tệp chưa có dòng dữ liệu nào. Hãy điền số liệu vào tệp mẫu rồi nhập lại',
    ],
  ])('says %j', (issue, sentence) => {
    expect(formatFileIssue(t, issue)).toBe(sentence);
  });
});

describe('formatSkipReason (UC 4.16, 2b to 2g, 2i)', () => {
  const context = { company: 'Mindra', salaryMonth: '2025-07' };
  const tell = (reason: IPayrollImportSkipReason, row = { lineNo: 2, employeeCode: 'NV012' }) =>
    formatSkipReason(t, row, reason, context);

  it.each<[IPayrollImportSkipReason, string]>([
    [
      { code: EPayrollImportSkipReason.EmployeeCodeMissing },
      'Dòng 2 của tệp: chưa có mã nhân viên, đã bỏ qua. Hãy điền mã nhân viên',
    ],
    [
      { code: EPayrollImportSkipReason.EmployeeNotFound },
      'Dòng 2 của tệp: mã nhân viên NV012 không có hồ sơ ở Mindra, đã bỏ qua. Hãy nhờ người giữ vai trò Nhân sự thêm hồ sơ nhân viên ở phần Quản trị rồi nhập lại dòng này',
    ],
    [
      { code: EPayrollImportSkipReason.EmployeeResigned },
      'Nhân viên đã nghỉ việc trước tháng 07/2025',
    ],
    [
      { code: EPayrollImportSkipReason.EmployeeAlreadyPaid },
      'Dòng 2 của tệp: nhân viên NV012 đã có lương nhập bù tháng 07/2025, đã bỏ qua. Hãy xóa lần nhập chưa ghi sổ, hoặc sửa bút toán đã ghi sổ, hoặc hủy lần nhập rồi nhập lại',
    ],
    [
      { code: EPayrollImportSkipReason.EntryReversed },
      'Dòng 2 của tệp: bút toán lương tháng 07/2025 của nhân viên NV012 đã bị đảo, đã bỏ qua. Hãy mở bút toán đó và bấm Lập lại bút toán đúng',
    ],
    [
      { code: EPayrollImportSkipReason.MonthMissing },
      'Dòng 2 của tệp: chưa có tháng lương, đã bỏ qua. Hãy điền tháng lương dạng mm/yyyy',
    ],
    [
      { code: EPayrollImportSkipReason.MonthInvalid, params: { salaryMonth: 'tháng 8' } },
      'Dòng 2 của tệp: tháng lương tháng 8 không đúng dạng mm/yyyy, đã bỏ qua. Hãy sửa tháng lương',
    ],
    [
      {
        code: EPayrollImportSkipReason.MonthMismatch,
        params: { salaryMonth: '2025-08', selectedMonth: '2025-07' },
      },
      'Dòng 2 của tệp: tháng lương 08/2025 khác tháng đã chọn 07/2025, đã bỏ qua. Hãy sửa tháng lương trong tệp hoặc chọn đúng tháng',
    ],
    [
      { code: EPayrollImportSkipReason.AmountInvalid, field: EPayrollImportColumn.Allowance },
      'Dòng 2 của tệp: cột Phụ cấp không hợp lệ, đã bỏ qua. Hãy nhập số đồng nguyên không âm',
    ],
    [
      { code: EPayrollImportSkipReason.AmountInvalid, field: EPayrollImportColumn.Salary },
      'Dòng 2 của tệp: cột Lương không hợp lệ, đã bỏ qua. Hãy nhập số đồng nguyên lớn hơn 0',
    ],
    [
      {
        code: EPayrollImportSkipReason.AmountTooLong,
        field: EPayrollImportColumn.NetPay,
        params: { digitCount: 16, maxDigits: 15 },
      },
      'Dòng 2 của tệp: cột Thực lĩnh có 16 chữ số, tối đa 15 chữ số. Đã bỏ qua. Hãy sửa số rồi nhập lại',
    ],
    [
      {
        code: EPayrollImportSkipReason.NetPayMismatch,
        params: { netPay: 19_800_000, expected: 19_780_000 },
      },
      'Dòng 2 của tệp: thực lĩnh 19.800.000 khác lương cộng phụ cấp trừ bảo hiểm, thuế, tạm ứng và khoản trừ khác là 19.780.000, đã bỏ qua. Hãy sửa số',
    ],
    [
      { code: EPayrollImportSkipReason.ExpenseAccountMissing },
      'Dòng 2 của tệp: chưa có tài khoản chi phí, đã bỏ qua. Hãy chọn tài khoản chi phí hoặc tài sản chi tiết nhất đang dùng',
    ],
    [
      { code: EPayrollImportSkipReason.ExpenseAccountInvalid, params: { accountCode: '642' } },
      'Dòng 2 của tệp: tài khoản chi phí 642 không dùng được, đã bỏ qua. Hãy chọn tài khoản chi phí hoặc tài sản chi tiết nhất đang dùng',
    ],
  ])('says %j', (reason, sentence) => {
    expect(tell(reason)).toBe(sentence);
  });

  it('names the other rows of a code that is on several, and how many there are', () => {
    const code = EPayrollImportSkipReason.EmployeeDuplicate;
    const say = (others: string, both: string): string =>
      `Dòng 2 của tệp: mã nhân viên NV012 trùng dòng ${others} của tệp, đã bỏ qua cả ${both} dòng. Mỗi nhân viên một dòng`;
    const firstTen = ['3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

    expect(tell({ code, params: { lineNos: ['5'], rowCount: 2 } })).toBe(say('5', 'hai'));
    expect(tell({ code, params: { lineNos: ['5', '9'], rowCount: 3 } })).toBe(say('5, 9', '3'));
    // The backend names ten rows at most.
    expect(tell({ code, params: { lineNos: firstTen, rowCount: 13 } })).toBe(
      say('3, 4, 5, 6, 7, 8, 9, 10, 11, 12, …', '13'),
    );
  });

  it('gives no amount to who may not see what each person is paid (1a)', () => {
    expect(tell({ code: EPayrollImportSkipReason.NetPayMismatch })).toBe(
      'Dòng 2 của tệp: thực lĩnh không khớp, đã bỏ qua. Hãy sửa số',
    );
  });

  it('reads an import made before v0.4.0, which says of an empty code that it is not found', () => {
    const row = { lineNo: 7, employeeCode: '' };

    expect(tell({ code: EPayrollImportSkipReason.EmployeeNotFound }, row)).toBe(
      'Dòng 7 của tệp: chưa có mã nhân viên, đã bỏ qua. Hãy điền mã nhân viên',
    );
    expect(tell({ code: EPayrollImportSkipReason.MonthMismatch })).toContain(
      'khác tháng đã chọn 07/2025',
    );
  });

  it('has a sentence for every reason', () => {
    const silent = Object.values(EPayrollImportSkipReason).filter((code) =>
      tell({ code, field: EPayrollImportColumn.Salary }).includes('skipReason'),
    );

    expect(silent).toEqual([]);
  });
});

describe('formatImportMark (UC 4.16, 2j and 2k)', () => {
  it('says which row is without its department, and why', () => {
    expect(
      formatImportMark(t, {
        lineNo: 2,
        code: EPayrollImportMarkCode.DepartmentRequired,
        params: { accountCode: '6421' },
      }),
    ).toBe(
      'Dòng 2 của tệp: tài khoản chi phí 6421 bắt buộc phòng ban mà ô Phòng ban để trống. Hãy điền mã phòng ban trước khi ghi sổ',
    );
    expect(
      formatImportMark(t, {
        lineNo: 3,
        code: EPayrollImportMarkCode.DepartmentInvalid,
        params: { departmentCode: 'KTX' },
      }),
    ).toBe(
      'Dòng 3 của tệp: phòng ban KTX không dùng được. Hãy điền mã phòng ban đang dùng ở FIN-01 trước khi ghi sổ',
    );
  });

  it('names no department to who may not see what each person is paid (QT-59 d)', () => {
    expect(
      formatImportMark(t, {
        lineNo: 3,
        code: EPayrollImportMarkCode.DepartmentInvalid,
        params: {},
      }),
    ).toBe(
      'Dòng 3 của tệp: phòng ban không dùng được. Hãy điền mã phòng ban đang dùng ở FIN-01 trước khi ghi sổ',
    );
  });
});
