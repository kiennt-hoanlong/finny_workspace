import {
  EAccountingPolicyKey,
  EApiErrorCode,
  EApprovalBlockedAction,
  EApprovalTargetType,
  EControlSettingKey,
} from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';
import { WRITE_ERROR_CASES } from '@/test-utils';

import {
  findApplyErrorText,
  findPolicyErrorText,
  getPolicyFieldErrorText,
  getRegulationFieldErrorText,
} from './policy-error-text';

const i18n = createI18n('vi');
const t = i18n.getFixedT('vi', 'accountingPolicy');
const tCommon = i18n.getFixedT('vi', 'common');

const locked = (mentions: string[]) =>
  new ApiError(409, 'refused', { code: EApiErrorCode.ApprovalTargetLocked, mentions });

describe('findPolicyErrorText, a parameter waiting for the CEO (FIN-21 4.9 1d)', () => {
  it('M8 names the parameter and the deed (MSG-CHUNG-09)', () => {
    expect(
      findPolicyErrorText(
        locked([EApprovalTargetType.ControlSetting, 'Hạn khóa kỳ', EApprovalBlockedAction.Update]),
        t,
        tCommon,
      ),
    ).toBe(
      'Tham số kiểm soát Hạn khóa kỳ đang có yêu cầu chờ xác nhận nên chưa sửa được. Hãy chờ kết quả hoặc rút yêu cầu đó',
    );
  });

  it('keeps its own sentence when the backend names nothing', () => {
    expect(findPolicyErrorText(locked([]), t, tCommon)).toBe(
      'Bản ghi đang chờ Tổng giám đốc xác nhận nên chưa sửa được. Hãy chờ kết quả hoặc rút yêu cầu',
    );
  });

  it.each(WRITE_ERROR_CASES)('says %s', (_, error, sentence) => {
    expect(findPolicyErrorText(error, t, tCommon)).toBe(sentence);
  });
});

describe('getRegulationFieldErrorText (Quy chế bước 2)', () => {
  it('R67 3a names the number and the company (MSG-CHUNG-24)', () => {
    expect(
      getRegulationFieldErrorText(
        {
          field: 'documentNo',
          code: EApiErrorCode.RegulationDocumentNoTaken,
          mentions: ['01/2027/QC-HL', 'Hoàn Long'],
        },
        'Số văn bản',
        t,
      ),
    ).toBe('Số văn bản 01/2027/QC-HL đã có ở Hoàn Long. Hãy nhập số văn bản khác');
  });

  it('3c names the empty field', () => {
    expect(
      getRegulationFieldErrorText(
        { field: 'content', code: EApiErrorCode.FieldRequired, mentions: [] },
        'Nội dung',
        t,
      ),
    ).toBe('Chưa nhập Nội dung. Hãy nhập Nội dung');
  });

  it('3c asks to choose the topic, picked from a list (MSG-CHUNG-15)', () => {
    expect(
      getRegulationFieldErrorText(
        { field: 'topic', code: EApiErrorCode.FieldRequired, mentions: [] },
        'Chủ đề',
        t,
      ),
    ).toBe('Chưa chọn Chủ đề. Hãy chọn Chủ đề');
  });
});

describe('a regulation accounts rest on (Quy chế 3b, QT-34 b)', () => {
  const kept = (mentions: string[]) =>
    findPolicyErrorText(
      new ApiError(409, 'refused', {
        code: EApiErrorCode.RegulationReferencedByAccount,
        mentions,
      }),
      t,
      tCommon,
    );

  it('R09 one account', () => {
    expect(kept(['01/2027/QC-HL', '136'])).toBe(
      'Quy chế 01/2027/QC-HL đang là căn cứ bỏ Khóa ghi sổ của tài khoản 136 nên không xóa được. Hãy giữ quy chế này',
    );
  });

  it('E54, R68 the first account, and how many others', () => {
    expect(kept(['02/2027/QC-HL', '136', '1'])).toBe(
      'Quy chế 02/2027/QC-HL đang là căn cứ bỏ Khóa ghi sổ của tài khoản 136 và 1 tài khoản khác nên không xóa được. Hãy giữ quy chế này',
    );
    expect(kept(['01/2027/QC-HL', '136', '2'])).toBe(
      'Quy chế 01/2027/QC-HL đang là căn cứ bỏ Khóa ghi sổ của tài khoản 136 và 2 tài khoản khác nên không xóa được. Hãy giữ quy chế này',
    );
  });
});

describe('getPolicyFieldErrorText (Lựa chọn bước 5)', () => {
  it('R69 a value sent too long names the choice (MSG-CHUNG-21)', () => {
    expect(
      getPolicyFieldErrorText(
        EApiErrorCode.PolicyValueTooLong,
        'Tỷ giá ghi sổ khi thu nợ, trả nợ',
        t,
      ),
    ).toBe('Tỷ giá ghi sổ khi thu nợ, trả nợ tối đa 500 ký tự. Hãy rút gọn');
  });
});

describe('a record saved since it was read (US-04 H81, MSG-CHUNG-02, 03)', () => {
  // 10:05 on 12/01/2027 in Vietnam.
  const AT = '2027-01-12T03:05:00.000Z';
  const NAME = 'Trần Thị B';
  const { PeriodLockDeadlineDay, ReminderIntervalDays } = EControlSettingKey;
  const { ToolAllocationMaxMonths } = EAccountingPolicyKey;
  const {
    ControlSettingChanged,
    ControlSettingChangedByYou,
    PolicyChoiceChanged,
    PolicyChoiceChangedByYou,
  } = EApiErrorCode;
  const textOf = (locale: 'vi' | 'en', code: EApiErrorCode, mentions: string[]) => {
    const instance = createI18n(locale);
    return findPolicyErrorText(
      new ApiError(409, 'refused', { code, mentions }),
      instance.getFixedT(locale, 'accountingPolicy'),
      instance.getFixedT(locale, 'common'),
    );
  };

  it.each([
    [
      ControlSettingChanged,
      [PeriodLockDeadlineDay, NAME, 'CHIEF_ACCOUNTANT', AT],
      'Tham số Hạn khóa kỳ đã được Trần Thị B, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      'The parameter Period lock deadline was changed by Trần Thị B, Chief accountant, at 10:05 12/01/2027. Reload the page to see the latest version',
    ],
    [
      ControlSettingChanged,
      [PeriodLockDeadlineDay, NAME, '', AT],
      'Tham số Hạn khóa kỳ đã được Trần Thị B đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      'The parameter Period lock deadline was changed by Trần Thị B at 10:05 12/01/2027. Reload the page to see the latest version',
    ],
    [
      ControlSettingChangedByYou,
      [PeriodLockDeadlineDay, AT],
      'Bạn vừa đổi tham số Hạn khóa kỳ ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      'You just changed the parameter Period lock deadline in another browser tab at 10:05 12/01/2027. Reload the page to see the latest version',
    ],
    [
      ControlSettingChanged,
      [ReminderIntervalDays, NAME, 'CEO', AT],
      'Lựa chọn của Tổng giám đốc Số ngày nhắc lại đã được Trần Thị B, Tổng giám đốc, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      'The CEO option Reminder interval was changed by Trần Thị B, CEO, at 10:05 12/01/2027. Reload the page to see the latest version',
    ],
    [
      ControlSettingChanged,
      [ReminderIntervalDays, NAME, '', AT],
      'Lựa chọn của Tổng giám đốc Số ngày nhắc lại đã được Trần Thị B đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      'The CEO option Reminder interval was changed by Trần Thị B at 10:05 12/01/2027. Reload the page to see the latest version',
    ],
    [
      ControlSettingChangedByYou,
      [ReminderIntervalDays, AT],
      'Bạn vừa đổi lựa chọn của Tổng giám đốc Số ngày nhắc lại ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      'You just changed the CEO option Reminder interval in another browser tab at 10:05 12/01/2027. Reload the page to see the latest version',
    ],
    [
      PolicyChoiceChanged,
      [ToolAllocationMaxMonths, '2027', NAME, 'CHIEF_ACCOUNTANT', AT],
      'Lựa chọn chính sách Số tháng phân bổ công cụ dụng cụ tối đa năm 2027 đã được Trần Thị B, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      /^The policy choice .+ of 2027 was changed by Trần Thị B, Chief accountant, at 10:05 12\/01\/2027\. Reload the page to see the latest version$/,
    ],
    [
      PolicyChoiceChanged,
      [ToolAllocationMaxMonths, '2027', NAME, '', AT],
      'Lựa chọn chính sách Số tháng phân bổ công cụ dụng cụ tối đa năm 2027 đã được Trần Thị B đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      /^The policy choice .+ of 2027 was changed by Trần Thị B at 10:05 12\/01\/2027\. Reload/,
    ],
    [
      PolicyChoiceChangedByYou,
      [ToolAllocationMaxMonths, '2027', AT],
      'Bạn vừa đổi lựa chọn chính sách Số tháng phân bổ công cụ dụng cụ tối đa năm 2027 ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      /^You just changed the policy choice .+ of 2027 in another browser tab at 10:05 12\/01\/2027\. Reload/,
    ],
  ])('%s %j', (code, mentions, vi, en) => {
    expect(textOf('vi', code, mentions)).toBe(vi);
    expect(textOf('en', code, mentions)).toEqual(
      typeof en === 'string' ? en : expect.stringMatching(en),
    );
  });

  it.each([
    [ControlSettingChanged, [PeriodLockDeadlineDay, '', '', AT]],
    [PolicyChoiceChanged, [ToolAllocationMaxMonths, '2027', '', '', AT]],
  ])('E65 %s: nobody to name', (code, mentions) => {
    expect(textOf('vi', code, mentions)).toBe(
      'Dữ liệu đã được người khác thay đổi. Hãy tải lại trang',
    );
  });
});

describe('findApplyErrorText (MSG-CHUNG-36)', () => {
  const failed = 'Áp dụng lựa chọn chính sách không thành công, dữ liệu chưa thay đổi. Hãy thử lại';

  it.each([
    ['with a reference code', { code: EApiErrorCode.Internal, requestId: 'E20270115-0932' }],
    ['without one', { code: EApiErrorCode.Internal }],
  ])('says nothing changed for a failure half way, %s', (_, body) => {
    expect(findApplyErrorText(new ApiError(500, 'English', body), t, tCommon)).toBe(failed);
  });

  it('says someone else did it when the year was deleted meanwhile (MSG-CHUNG-04)', () => {
    const gone = new ApiError(404, 'English', { code: EApiErrorCode.NotFound });
    expect(findApplyErrorText(gone, t, tCommon)).toBe(
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    );
  });

  it('leaves a refusal and a lost connection to their own sentences', () => {
    expect(findApplyErrorText(new NetworkError(), t, tCommon)).toBe(tCommon('error.notSaved'));
    const applied = new ApiError(409, 'English', { code: EApiErrorCode.PolicyYearAlreadyApplied });
    expect(findApplyErrorText(applied, t, tCommon)).toBe(t('error.POLICY_YEAR_ALREADY_APPLIED'));
  });
});
