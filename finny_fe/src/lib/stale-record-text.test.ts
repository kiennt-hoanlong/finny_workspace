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

  it('says it in common words when nothing tells who and when', () => {
    expect(textOf(RecordChanged, ['PROJECT', 'DA-01', ''])).toBe(tCommon('error.changedSinceRead'));
  });

  it('leaves every other failure alone', () => {
    expect(findStaleRecordText(refusal(EApiErrorCode.NotFound, []), tCommon)).toBeNull();
  });
});
