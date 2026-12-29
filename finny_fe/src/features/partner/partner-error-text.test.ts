import { EApiErrorCode, ECompanyRole } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';

import { getPartnerErrorText, isPartnerOutOfDate } from './partner-error-text';

import type { TPartnerCommand } from './partner-error-text';

const t = createI18n('vi').getFixedT('vi', 'partner');
/** 10:05 on 12/01/2027 in Vietnam. */
const AT = '2027-01-12T03:05:00.000Z';
const RECORD = t('record.partner', { code: 'DT00125' });

const refusal = (code: EApiErrorCode, mentions?: string[]): ApiError =>
  new ApiError(409, 'English text for logs', { code, mentions });

const describeSave = (error: unknown): string =>
  getPartnerErrorText(error, { record: RECORD, command: 'save' }, t);

describe('getPartnerErrorText', () => {
  it('says who saved the record meanwhile, in what role and when (MSG-CHUNG-02)', () => {
    const error = refusal(EApiErrorCode.ChangedSinceRead, [
      'Trần Thị Bình',
      ECompanyRole.Accountant,
      AT,
    ]);

    expect(describeSave(error)).toBe(
      'Đối tác DT00125 đã được Trần Thị Bình, Kế toán, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('leaves the role out for someone with several roles, or none', () => {
    const error = refusal(EApiErrorCode.ChangedSinceRead, ['Trần Thị Bình', '', AT]);

    expect(describeSave(error)).toBe(
      'Đối tác DT00125 đã được Trần Thị Bình đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('says it was the user, in another tab (MSG-CHUNG-03)', () => {
    expect(describeSave(refusal(EApiErrorCode.ChangedSinceReadByYou, [AT]))).toBe(
      'Bạn vừa đổi đối tác DT00125 ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('says who deleted the partner, by the code it had (MSG-CHUNG-10)', () => {
    const error = refusal(EApiErrorCode.PartnerRemoved, [
      'DT00019',
      'Trần Thị Bình',
      ECompanyRole.Accountant,
      AT,
    ]);

    expect(describeSave(error)).toBe(
      'Đối tác DT00019 đã được Trần Thị Bình, Kế toán, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
  });

  it.each<[TPartnerCommand, string]>([
    ['save', 'không sửa được. Hãy làm việc này ở đối tác giữ lại DT00125'],
    // To a merged partner, changing its account is editing it.
    ['change', 'không sửa được. Hãy làm việc này ở đối tác giữ lại DT00125'],
    ['deactivate', 'không ngừng dùng được. Hãy làm việc này ở đối tác giữ lại DT00125'],
    ['activate', 'không dùng lại được. Hãy làm việc này ở đối tác giữ lại DT00125'],
    ['delete', 'không xóa được. Hãy làm việc này ở đối tác giữ lại DT00125'],
    ['changeCode', 'không đổi mã được. Hãy làm việc này ở đối tác giữ lại DT00125'],
    ['use', 'không dùng được. Hãy dùng đối tác giữ lại DT00125'],
  ])('says what a merged partner cannot do any more: %s (MSG-CHUNG-05)', (command, end) => {
    const error = refusal(EApiErrorCode.PartnerMerged, ['DT00131', 'DT00125']);

    expect(getPartnerErrorText(error, { record: RECORD, command }, t)).toBe(
      `Đối tác DT00131 đang ở trạng thái Đã gộp nên ${end}`,
    );
  });

  // The backend before this release names nobody.
  it.each([
    ['CHANGED_SINCE_READ', refusal(EApiErrorCode.ChangedSinceRead)],
    ['PARTNER_MERGED', refusal(EApiErrorCode.PartnerMerged)],
    ['PARTNER_REMOVED', refusal(EApiErrorCode.PartnerRemoved)],
  ])('says someone else changed the record when %s names nobody', (_code, error) => {
    expect(describeSave(error)).toBe('Dữ liệu đã được người khác thay đổi. Hãy tải lại trang');
  });

  it.each([
    ['the same change made first', refusal(EApiErrorCode.DoneBySomeoneElse)],
    ['a record that is gone', new ApiError(404, '', { code: EApiErrorCode.NotFound })],
  ])('says that someone else did it: %s (MSG-CHUNG-04)', (_case, error) => {
    expect(describeSave(error)).toBe('Việc này vừa được người khác làm. Hãy tải lại trang');
  });

  it('says that nothing was saved when "Lưu" got no answer (MSG-CHUNG-34)', () => {
    expect(describeSave(new NetworkError())).toBe(
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
    );
  });

  it('does not speak of data or of "Lưu" to someone who pressed another button', () => {
    expect(
      getPartnerErrorText(new NetworkError(), { record: RECORD, command: 'deactivate' }, t),
    ).toBe('Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.');
  });

  describe('a deletion that failed (UC 4.8 4a)', () => {
    const describeDeletion = (error: unknown): string =>
      getPartnerErrorText(error, { record: RECORD, command: 'delete' }, t);

    it('says that nothing changed, the server having undone it whole', () => {
      expect(describeDeletion(new ApiError(500, '', { code: EApiErrorCode.Internal }))).toBe(
        'Xóa không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
      );
    });

    it('does not say so after a timeout: the partner may be gone', () => {
      expect(describeDeletion(new ApiError(504, '', null))).toMatch(
        /^Máy chủ phản hồi quá lâu\. Thao tác có thể đã được thực hiện/,
      );
    });
  });
});

describe('isPartnerOutOfDate', () => {
  it.each([
    [EApiErrorCode.ChangedSinceRead, true],
    [EApiErrorCode.ChangedSinceReadByYou, true],
    [EApiErrorCode.DoneBySomeoneElse, true],
    [EApiErrorCode.PartnerMerged, true],
    [EApiErrorCode.PartnerRemoved, true],
    [EApiErrorCode.PartnerCodeTaken, false],
    [EApiErrorCode.Internal, false],
  ])('%s: %s', (code, isOutOfDate) => {
    expect(isPartnerOutOfDate(refusal(code))).toBe(isOutOfDate);
  });
});
