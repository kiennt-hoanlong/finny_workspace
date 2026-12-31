import { EApiErrorCode } from '@finny/shared';

import { createI18n } from '@/i18n';

import { ApiError } from './api-error';
import { getWriteErrorText } from './error-text';
import { findStaleRecordText } from './stale-record-text';

const { RecordChanged, RecordChangedByYou, RecordRemoved } = EApiErrorCode;
/** 10:05 in Vietnam. */
const AT = '2027-01-12T03:05:00.000Z';
const WHO = ['Trần Thị B', 'CHIEF_ACCOUNTANT', AT];

const refusal = (code: EApiErrorCode, mentions: string[]): ApiError =>
  new ApiError(409, 'English text for logs', { code, mentions });

describe('findStaleRecordText (FIN-01 mục 6 dòng 7)', () => {
  const tCommon = createI18n('vi').getFixedT('vi', 'common');
  const textOf = (code: EApiErrorCode, mentions: string[]) =>
    getWriteErrorText(refusal(code, mentions), tCommon);

  it('says who changed the record and when (MSG-CHUNG-02)', () => {
    expect(textOf(RecordChanged, ['PROJECT', 'DA-01', '', ...WHO])).toBe(
      'Dự án DA-01 đã được Trần Thị B, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
    expect(textOf(RecordChanged, ['PROJECT', 'DA-01', '', 'Trần Thị B', '', AT])).toBe(
      'Dự án DA-01 đã được Trần Thị B đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('tells the user they changed it themselves (MSG-CHUNG-03)', () => {
    expect(textOf(RecordChangedByYou, ['PROJECT', 'DA-01', '', AT])).toBe(
      'Bạn vừa đổi dự án DA-01 ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('says who deleted it (MSG-CHUNG-10)', () => {
    expect(textOf(RecordRemoved, ['CURRENCY', 'USD', '', ...WHO])).toBe(
      'Loại tiền USD đã được Trần Thị B, Kế toán trưởng, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
  });

  it.each([
    [['PROJECT_SUB_ITEM', 'HM-01', ''], 'Hạng mục HM-01'],
    [['VOUCHER_TYPE', 'PC', ''], 'Loại chứng từ PC'],
    [
      ['VOUCHER_ATTACHMENT_RULE', 'PC', 'Hoàn Long'],
      'Quy định đính kèm của loại chứng từ PC ở Hoàn Long',
    ],
    [['VOUCHER_ATTACHMENT_RULE', 'PC', ''], 'Quy định đính kèm dùng chung của loại chứng từ PC'],
    [['DEFAULT_ACCOUNT', 'Phiếu chi', 'CASH'], 'Tài khoản ngầm định của Phiếu chi, dòng Tiền'],
    [['DEFAULT_ACCOUNT', '', 'CASH'], 'Tài khoản ngầm định dòng Tiền'],
    [['CASH_SOURCE', 'VCB', ''], 'Nguồn tiền VCB'],
    [['ACCOUNTING_REGULATION', '01/QC', ''], 'Quy chế 01/QC'],
    // FIN-01 mục 7.2 điểm 3.
    [['USER', 'Lê Văn C', ''], 'Người dùng Lê Văn C'],
    [['COMPANY', 'HL', ''], 'Pháp nhân HL'],
    [['DEPARTMENT', 'QC', ''], 'Phòng ban QC'],
    [['EMPLOYEE', 'NV-01', ''], 'Hồ sơ nhân viên NV-01'],
    [['ROLE_PERMISSION', 'Kế toán', ''], 'Ma trận quyền của vai trò Kế toán'],
    [['USER_COMPANY_ROLE', 'Lê Văn C', 'Mindra'], 'Vai trò của Lê Văn C tại Mindra'],
  ])('names %j', (record, name) => {
    const text = findStaleRecordText(
      refusal(RecordChanged, [...record, ...WHO]),
      tCommon,
      (detail) => (detail === 'CASH' ? 'Tiền' : detail),
    );
    expect(text?.startsWith(`${name} đã được Trần Thị B`)).toBe(true);
  });

  it('names Finny when nobody did it', () => {
    expect(textOf(RecordChanged, ['VOUCHER_TYPE', 'PCT', '', '', '', AT])).toBe(
      'Loại chứng từ PCT đã được Hệ thống đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('US-03 E150 says all of it in English, names and roles included', () => {
    const tEnglish = createI18n('en').getFixedT('en', 'common');
    const describeRole = (detail: string): string => (detail === 'CASH' ? 'Cash' : detail);
    const say = (code: EApiErrorCode, mentions: string[]) =>
      findStaleRecordText(refusal(code, mentions), tEnglish, describeRole);
    const CURRENCY = ['CURRENCY', 'USD', ''];
    const RULE = ['VOUCHER_ATTACHMENT_RULE', 'PC', 'Hoàn Long'];
    const DEFAULT = ['DEFAULT_ACCOUNT', 'PC', 'CASH'];

    expect(say(RecordChanged, [...CURRENCY, ...WHO])).toBe(
      'Currency USD was changed by Trần Thị B, Chief accountant, at 10:05 12/01/2027. Reload the page to see the latest version',
    );
    expect(say(RecordChanged, [...CURRENCY, '', '', AT])).toBe(
      'Currency USD was changed by the system at 10:05 12/01/2027. Reload the page to see the latest version',
    );
    expect(say(RecordRemoved, [...RULE, ...WHO])).toBe(
      'The attachment rule of voucher type PC at Hoàn Long was deleted by Trần Thị B, Chief accountant, at 10:05 12/01/2027. Reload the page',
    );
    expect(say(RecordRemoved, [...RULE, 'Trần Thị B', '', AT])).toBe(
      'The attachment rule of voucher type PC at Hoàn Long was deleted by Trần Thị B at 10:05 12/01/2027. Reload the page',
    );
    expect(say(RecordChangedByYou, [...DEFAULT, AT])).toBe(
      'You just changed the default account of PC, line Cash in another browser tab at 10:05 12/01/2027. Reload the page to see the latest version',
    );
  });

  it('says the name of a role in the language of the app', () => {
    const tEnglish = createI18n('en').getFixedT('en', 'common');
    const say = (name: string) =>
      findStaleRecordText(refusal(RecordChangedByYou, ['ROLE_PERMISSION', name, '', AT]), tEnglish);
    expect(say('Kế toán')).toContain('the permission matrix of role Accountant in another');
    expect(say('Kế toán viên')).toContain('the permission matrix of role Kế toán viên in another');
  });

  it('says it in common words when nothing tells who and when', () => {
    expect(textOf(RecordChanged, ['PROJECT', 'DA-01', ''])).toBe(tCommon('error.changedSinceRead'));
  });

  it('leaves every other failure alone', () => {
    expect(findStaleRecordText(refusal(EApiErrorCode.NotFound, []), tCommon)).toBeNull();
  });
});
