import { EApiErrorCode } from '@finny/shared';

import { ApiError, NetworkError } from '@/lib';

const REQUEST_ID = 'E20270115-0932';

const refusal = (status: number, code: EApiErrorCode): ApiError =>
  new ApiError(status, 'English', { code, requestId: REQUEST_ID });

const movedCompany = (): ApiError => {
  const error = refusal(409, EApiErrorCode.WorkingCompanyChanged);
  error.noteKnownMove();
  return error;
};

const NOT_SAVED =
  'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại';
const DONE_BY_SOMEONE_ELSE = 'Việc này vừa được người khác làm. Hãy tải lại trang';
const OTHER_COMPANY = 'Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu';

/** What every screen of FIN-02 says of a failed write no rule of its own explains (2.3). */
export const WRITE_ERROR_CASES: [name: string, error: Error, sentence: string][] = [
  ['no answer (MSG-CHUNG-34)', new NetworkError(), NOT_SAVED],
  [
    'a record gone meanwhile (MSG-CHUNG-04)',
    refusal(404, EApiErrorCode.NotFound),
    DONE_BY_SOMEONE_ELSE,
  ],
  [
    'another working company (2.3 dòng 9)',
    refusal(409, EApiErrorCode.WorkingCompanyChanged),
    OTHER_COMPANY,
  ],
  ['the same, once it is known which', movedCompany(), OTHER_COMPANY],
  [
    'the audit line not written (FIN-21 UC 4.1, E1)',
    refusal(500, EApiErrorCode.AuditLogWriteFailed),
    'Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại',
  ],
  [
    'an unexpected failure (2.3 dòng 12)',
    refusal(400, EApiErrorCode.BadRequest),
    `Hệ thống gặp lỗi, mã tra cứu ${REQUEST_ID}. Hãy thử lại hoặc gửi mã này cho quản trị viên`,
  ],
  [
    'an unexpected failure without a code',
    new ApiError(400, 'English'),
    'Đã có lỗi xảy ra. Vui lòng thử lại.',
  ],
];
