import { EApiErrorCode } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';
import { WRITE_ERROR_CASES } from '@/test-utils';

import { getPeriodErrorText } from './period-error-text';

import type { TPeriodFailedKey } from './period-error-text';

const i18n = createI18n('vi');
const textOf = (error: unknown, failedKey: TPeriodFailedKey): string =>
  getPeriodErrorText(error, {
    t: i18n.getFixedT('vi', 'fiscalYear'),
    tCommon: i18n.getFixedT('vi', 'common'),
    companyName: 'Mindra',
    failedKey,
  });

describe('getPeriodErrorText', () => {
  it.each(WRITE_ERROR_CASES)('says %s', (_, error, sentence) => {
    expect(textOf(error, 'periodLock.failed')).toBe(sentence);
    expect(textOf(error, 'periodReopen.failed')).toBe(sentence);
  });

  it.each(WRITE_ERROR_CASES)(
    '"Kiểm tra sổ", which saves nothing, says %s',
    (_, error, sentence) => {
      expect(textOf(error, 'ledgerCheck')).toBe(
        error instanceof NetworkError
          ? 'Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.'
          : sentence,
      );
    },
  );

  it.each([500, 502])('keeps the sentence of a failure mid-way for a %i', (status) => {
    const error = new ApiError(status, 'English', { requestId: 'E20270115-0932' });
    expect(textOf(error, 'periodLock.failed')).toBe(
      'Khóa kỳ không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    );
    expect(textOf(error, 'ledgerCheck')).toContain('mã tra cứu E20270115-0932');
  });

  it('T2 says a missing permission, and whom to ask', () => {
    const error = new ApiError(403, 'English', { code: EApiErrorCode.PermissionDenied });
    expect(textOf(error, 'periodLock.failed')).toBe(
      'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    );
  });
});
