import { EApiErrorCode } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';

import {
  getFiscalYearErrorField,
  getFiscalYearErrorSourceFields,
  getFiscalYearErrorText,
  splitFiscalYearError,
} from './fiscal-year-error-text';

const i18n = createI18n('vi');
const context = {
  t: i18n.getFixedT('vi', 'fiscalYear'),
  tAccount: i18n.getFixedT('vi', 'account'),
  tCommon: i18n.getFixedT('vi', 'common'),
  companyName: 'Mindra',
  isAdministrator: false,
};

const refusal = (status: number, code: string, mentions: string[] = []): ApiError =>
  new ApiError(status, 'English', { code, mentions });

const textOf = (code: string, mentions: string[] = [], isAdministrator = false): string =>
  getFiscalYearErrorText(refusal(409, code, mentions), { ...context, isAdministrator });

describe('getFiscalYearErrorText, word for word as UC 4.3 writes it', () => {
  it.each([
    [
      '5a',
      EApiErrorCode.FiscalYearTaken,
      ['Hoàn Long', '2027'],
      'Hoàn Long đã có năm tài chính 2027. Hãy chọn năm khác',
    ],
    [
      '5b',
      EApiErrorCode.FiscalYearStartNotContiguous,
      ['2028-01-01', '2027'],
      'Năm tài chính phải bắt đầu ngày 01/01/2028, ngay sau ngày kết thúc của năm 2027. Hãy sửa ngày bắt đầu',
    ],
    [
      '5b (QT-13 e)',
      EApiErrorCode.FiscalYearBeforeFirst,
      ['Hoàn Long', '2025', '2024'],
      'Hoàn Long đã có năm tài chính từ 2025, không mở lùi về năm 2024. Hãy chọn năm kế tiếp',
    ],
    [
      '5c',
      EApiErrorCode.FiscalYearNotTwelveMonths,
      ['2028-12-31'],
      'Năm tài chính phải dài đúng 12 tháng. Hãy chọn ngày kết thúc 31/12/2028',
    ],
    [
      '5d too long',
      EApiErrorCode.FirstFiscalYearTooLong,
      [],
      'Năm tài chính đầu tiên phải ngắn hơn 15 tháng. Hãy sửa ngày kết thúc',
    ],
    [
      '5d too short',
      EApiErrorCode.FirstFiscalYearTooShort,
      ['2028-12-31'],
      'Năm đầu ngắn hơn 90 ngày phải cộng vào năm sau. Hãy chọn ngày kết thúc 31/12/2028',
    ],
    [
      '5d end of quarter',
      EApiErrorCode.FirstFiscalYearEndNotQuarter,
      ['2028-12-31'],
      'Năm tài chính đầu tiên phải kết thúc ngày cuối quý. Hãy chọn ngày kết thúc 31/12/2028',
    ],
    [
      '5e',
      EApiErrorCode.FiscalYearStartNotQuarter,
      [],
      'Năm tài chính phải bắt đầu ngày đầu quý. Hãy chọn ngày 01/01, 01/04, 01/07 hoặc 01/10',
    ],
    [
      '5f',
      EApiErrorCode.FiscalYearEndMismatch,
      ['2027', '2028-12-31'],
      'Năm 2027 không khớp ngày kết thúc 31/12/2028. Hãy sửa năm hoặc ngày kết thúc',
    ],
    [
      'issue #10, 3',
      EApiErrorCode.FiscalYearEndNotAfterStart,
      [],
      'Ngày kết thúc phải sau ngày bắt đầu. Hãy sửa ngày kết thúc',
    ],
    [
      '1a',
      EApiErrorCode.FiscalYearGapWithNext,
      ['2027', '2028'],
      'Năm tài chính 2027 không còn nối liền năm tài chính 2028. Hãy sửa ngày kết thúc',
    ],
    [
      '1b',
      EApiErrorCode.FiscalYearGapWithPrevious,
      ['2028', '2027'],
      'Năm tài chính 2028 không còn nối liền năm tài chính 2027. Hãy sửa ngày bắt đầu',
    ],
    [
      '3a',
      EApiErrorCode.FsIssuedOnInvalid,
      [],
      'Ngày phát hành phải sau ngày kết thúc năm tài chính và không ở tương lai. Hãy nhập lại ngày phát hành',
    ],
    [
      '3b',
      EApiErrorCode.FsIssuedOnCannotClear,
      [],
      'Ngày phát hành đã điền không xóa được. Hãy sửa sang ngày đúng nếu điền nhầm',
    ],
    [
      '3e',
      EApiErrorCode.UploadFileTooLarge,
      ['bctc.pdf'],
      'Tệp bctc.pdf lớn hơn 20 MB. Hãy giảm dung lượng hoặc chọn tệp khác',
    ],
    ['3e', EApiErrorCode.UploadFileNotStored, [], 'Tải tệp không thành công. Hãy thử lại'],
    [
      'QT-93 h',
      EApiErrorCode.FiscalYearFieldLocked,
      [],
      'Mục này đã bị khóa hoặc nạp sẵn nên không đổi được. Hãy giữ nguyên',
    ],
    [
      'QT-14.1 a',
      EApiErrorCode.FirstPeriodChiefAccountantOnly,
      [],
      'Chỉ Kế toán trưởng chọn được kỳ đầu tiên',
    ],
    [
      '4a',
      EApiErrorCode.FiscalYearHasData,
      ['2027'],
      'Năm tài chính 2027 đã có dữ liệu nên không xóa được. Năm này giữ nguyên trong danh sách. Hãy dùng năm này như bình thường; chỉ xóa được năm còn trống',
    ],
    [
      '4b',
      EApiErrorCode.FiscalYearBetweenYears,
      [],
      'Năm này nằm giữa hai năm tài chính khác nên không xóa được. Hãy xóa năm đầu hoặc năm cuối trước',
    ],
  ])('%s', (_case, code, mentions, sentence) => {
    expect(textOf(code, mentions)).toBe(sentence);
  });

  it('E13 names who changed the year, their role and when, in Vietnam time', () => {
    expect(
      textOf(EApiErrorCode.FiscalYearChanged, [
        '2027',
        'Trần Thị Hạnh',
        'CHIEF_ACCOUNTANT',
        '2027-01-12T03:05:00.000Z',
      ]),
    ).toBe(
      'Năm tài chính 2027 đã được Trần Thị Hạnh, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('E13 names who deleted the year; a role and a time already written are kept', () => {
    expect(
      textOf(EApiErrorCode.FiscalYearRemoved, [
        '2029',
        'Trần Thị Hạnh',
        'Kế toán trưởng',
        '10:05 12/01/2027',
      ]),
    ).toBe(
      'Năm tài chính 2029 đã được Trần Thị Hạnh, Kế toán trưởng, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
  });

  it('E13 leaves the role out when the answer names none', () => {
    const mentions = ['2027', 'Trần Thị Hạnh', '', '2027-01-12T03:05:00.000Z'];

    expect(textOf(EApiErrorCode.FiscalYearChanged, mentions)).toBe(
      'Năm tài chính 2027 đã được Trần Thị Hạnh đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
    expect(textOf(EApiErrorCode.FiscalYearRemoved, mentions)).toBe(
      'Năm tài chính 2027 đã được Trần Thị Hạnh xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
  });

  it('E13 says the common words when the name or the time is empty', () => {
    expect(
      textOf(EApiErrorCode.FiscalYearChanged, [
        '2027',
        '',
        'CHIEF_ACCOUNTANT',
        '2027-01-12T03:05:00.000Z',
      ]),
    ).toBe('Dữ liệu đã được người khác thay đổi. Hãy tải lại trang');
    expect(
      textOf(EApiErrorCode.FiscalYearRemoved, ['2027', 'Trần Thị Hạnh', 'CHIEF_ACCOUNTANT', '']),
    ).toBe('Dữ liệu đã được người khác thay đổi. Hãy tải lại trang');
  });

  it('E13 says the common words when the answer does not say who and when', () => {
    expect(textOf(EApiErrorCode.FiscalYearChanged, ['2027'])).toBe(
      'Dữ liệu đã được người khác thay đổi. Hãy tải lại trang',
    );
    expect(textOf(EApiErrorCode.FiscalYearRemoved)).toBe(
      'Dữ liệu đã được người khác thay đổi. Hãy tải lại trang',
    );
  });

  it('R28 names the inactive company', () => {
    expect(textOf(EApiErrorCode.CompanyInactive)).toBe(
      'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
    );
  });

  it('R26, R27 refuse with the sentence of the catalogues, and its own for the administrator', () => {
    expect(textOf(EApiErrorCode.PermissionDenied)).toBe(
      'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    );
    expect(textOf(EApiErrorCode.PermissionDenied, [], true)).toBe(
      'Vai trò Quản trị không xem, không sửa số liệu kế toán. Hãy nhờ Kế toán trưởng nếu cần số liệu',
    );
  });

  it('R32 leaves a failure with no sentence of its own to the common words', () => {
    expect(getFiscalYearErrorText(new ApiError(500, 'English', null), context)).toBe(
      context.tCommon('error.unexpected'),
    );
    expect(getFiscalYearErrorText(new NetworkError(), context)).toBe(
      context.tCommon('error.network'),
    );
  });
});

describe('getFiscalYearErrorField', () => {
  it('R01 puts 5a under "Năm" and 3a under the issue date (Figma 752:25603, 752:26035)', () => {
    expect(getFiscalYearErrorField(refusal(409, EApiErrorCode.FiscalYearTaken))).toBe('year');
    expect(getFiscalYearErrorField(refusal(409, EApiErrorCode.FsIssuedOnInvalid))).toBe(
      'fsIssuedOn',
    );
  });

  it('has no field for a refusal about the whole year, or for another failure', () => {
    expect(getFiscalYearErrorField(refusal(409, EApiErrorCode.FiscalYearChanged))).toBeNull();
    expect(getFiscalYearErrorField(new NetworkError())).toBeNull();
  });
});

describe('splitFiscalYearError (bước 5: mỗi ô một câu)', () => {
  const year = {
    field: 'year',
    code: EApiErrorCode.FiscalYearEndMismatch,
    mentions: ['2030', '2029-03-31'],
  };
  const startDate = {
    field: 'startDate',
    code: EApiErrorCode.FiscalYearStartNotContiguous,
    mentions: ['2028-01-01', '2027'],
  };

  it('E43 makes a refusal of each field, each with its own sentence', () => {
    const error = new ApiError(409, 'English', { ...year, fieldErrors: [year, startDate] });

    const parts = splitFiscalYearError(error);

    expect(parts.map(getFiscalYearErrorField)).toEqual(['year', 'startDate']);
    expect(parts.map((part) => getFiscalYearErrorText(part, context))).toEqual([
      'Năm 2030 không khớp ngày kết thúc 31/03/2029. Hãy sửa năm hoặc ngày kết thúc',
      'Năm tài chính phải bắt đầu ngày 01/01/2028, ngay sau ngày kết thúc của năm 2027. Hãy sửa ngày bắt đầu',
    ]);
  });

  it('keeps a refusal without fields, or naming one the form has not, as it came', () => {
    const plain = refusal(409, EApiErrorCode.FiscalYearTaken, ['Mindra', '2027']);
    const foreign = new ApiError(400, 'English', {
      code: EApiErrorCode.FieldsRejected,
      fieldErrors: [year, { field: 'reason', code: EApiErrorCode.FieldRequired, mentions: [] }],
    });

    expect(splitFiscalYearError(plain)).toEqual([plain]);
    expect(splitFiscalYearError(foreign)).toEqual([foreign]);
  });
});

describe('the year waiting for the CEO (QT-93 f)', () => {
  it('R33 names the year and what was refused', () => {
    expect(textOf(EApiErrorCode.ApprovalTargetLocked, ['FISCAL_YEAR', '2027', 'UPDATE'])).toBe(
      'Năm tài chính 2027 đang có yêu cầu chờ xác nhận nên chưa sửa được. Hãy chờ kết quả hoặc rút yêu cầu đó',
    );
  });
});

describe('getFiscalYearErrorSourceFields', () => {
  it('5f is about "Năm" and the end date, though it shows under "Năm"', () => {
    expect(
      getFiscalYearErrorSourceFields(refusal(409, EApiErrorCode.FiscalYearEndMismatch)),
    ).toEqual(['year', 'endDate']);
  });

  it.each([
    EApiErrorCode.FirstFiscalYearTooShort,
    EApiErrorCode.FirstFiscalYearTooLong,
    EApiErrorCode.FirstFiscalYearEndNotQuarter,
  ])('%s names an end day reckoned from the start date: it is about both', (code) => {
    expect(getFiscalYearErrorSourceFields(refusal(409, code))).toEqual(['endDate', 'startDate']);
  });

  it('a refusal about one field names that field', () => {
    expect(getFiscalYearErrorSourceFields(refusal(409, EApiErrorCode.FiscalYearTaken))).toEqual([
      'year',
    ]);
  });

  it('a refusal about the whole year names none', () => {
    expect(getFiscalYearErrorSourceFields(refusal(409, EApiErrorCode.FiscalYearChanged))).toEqual(
      [],
    );
  });
});
