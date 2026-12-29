import { EApiErrorCode, ECompanyRole } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';
import { partnerCompanySettingFixture, savedCompanySettingFixture } from '@/test-utils';

import {
  formatCompanySettingCompany,
  formatCompanySettingValue,
  getCompanySettingErrorText,
  toPartnerCompanySettingFormValues,
} from './company-setting-format';

const t = createI18n('vi').getFixedT('vi', 'partner');

const refusal = (status: number, code: EApiErrorCode, mentions?: string[]) =>
  new ApiError(status, '', { code, mentions });

describe('formatCompanySettingCompany', () => {
  it('marks a company that saved nothing of its own (UC 4.7 step 1)', () => {
    expect(formatCompanySettingCompany(partnerCompanySettingFixture, t)).toBe(
      'Hoàn Long · mặc định',
    );
    expect(formatCompanySettingCompany(savedCompanySettingFixture, t)).toBe('Mindra');
  });
});

describe('formatCompanySettingValue', () => {
  const { applied } = savedCompanySettingFixture;

  it('writes the limit in the vi-VN form, its decimals only when it has some', () => {
    expect(formatCompanySettingValue(applied, 'creditLimit', t)).toBe('500.000.000');
    expect(formatCompanySettingValue({ ...applied, creditLimit: '1234.5' }, 'creditLimit', t)).toBe(
      '1.234,50',
    );
  });

  it('writes the accounts and the terms as they are, a term of 0 days included', () => {
    expect(formatCompanySettingValue(applied, 'receivableAccountCode', t)).toBe('1311');
    expect(formatCompanySettingValue(applied, 'receivableCreditDays', t)).toBe('45');
    expect(
      formatCompanySettingValue({ ...applied, payableCreditDays: 0 }, 'payableCreditDays', t),
    ).toBe('0');
  });

  it('shows "—" where no value applies', () => {
    const none = { ...applied, creditLimit: null, payableCreditDays: null };
    expect(formatCompanySettingValue(none, 'creditLimit', t)).toBe('—');
    expect(formatCompanySettingValue(none, 'payableCreditDays', t)).toBe('—');
  });
});

describe('toPartnerCompanySettingFormValues', () => {
  it('leaves every box empty for a company that saved nothing', () => {
    expect(toPartnerCompanySettingFormValues(null)).toEqual({
      receivableAccountCode: '',
      payableAccountCode: '',
      creditLimit: '',
      receivableCreditDays: '',
      payableCreditDays: '',
    });
  });

  it('fills the boxes with what the company saved, a term of 0 days as 0', () => {
    expect(
      toPartnerCompanySettingFormValues({
        receivableAccountCode: '1311',
        payableAccountCode: null,
        creditLimit: '1234.5',
        receivableCreditDays: 0,
        payableCreditDays: null,
      }),
    ).toEqual({
      receivableAccountCode: '1311',
      payableAccountCode: '',
      creditLimit: '1234.5',
      receivableCreditDays: '0',
      payableCreditDays: '',
    });
  });
});

describe('getCompanySettingErrorText', () => {
  const setting = { code: 'DT00125', company: 'Mindra' };

  it('names the company of the row when it has stopped (409)', () => {
    expect(
      getCompanySettingErrorText(refusal(409, EApiErrorCode.CompanyInactive), setting, t),
    ).toBe('Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại');
  });

  it('leaves an inactive working company (403) to the common words', () => {
    expect(
      getCompanySettingErrorText(refusal(403, EApiErrorCode.CompanyInactive), setting, t),
    ).toBe('Công ty đang làm việc đã ngừng hoạt động. Bạn chỉ xem được, không ghi được.');
  });

  it('names the setting someone else saved meanwhile (MSG-CHUNG-02)', () => {
    const error = refusal(409, EApiErrorCode.ChangedSinceRead, [
      'Trần Thị Bình',
      ECompanyRole.Accountant,
      '2027-01-12T03:05:00.000Z',
    ]);

    expect(getCompanySettingErrorText(error, setting, t)).toBe(
      'Thiết lập của DT00125 tại Mindra đã được Trần Thị Bình, Kế toán, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('sends the user to the partner kept once theirs is merged (MSG-CHUNG-05)', () => {
    const error = refusal(409, EApiErrorCode.PartnerMerged, ['DT00131', 'DT00125']);

    expect(getCompanySettingErrorText(error, setting, t)).toBe(
      'Đối tác DT00131 đang ở trạng thái Đã gộp nên không sửa được. Hãy làm việc này ở đối tác giữ lại DT00125',
    );
  });

  it('gives the common words to any other failure', () => {
    expect(
      getCompanySettingErrorText(refusal(403, EApiErrorCode.PermissionDenied), setting, t),
    ).toBe('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên');
  });

  it('says nothing was saved when the connection drops on "Lưu" (MSG-CHUNG-34)', () => {
    expect(getCompanySettingErrorText(new NetworkError(), setting, t)).toBe(
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
    );
  });
});
