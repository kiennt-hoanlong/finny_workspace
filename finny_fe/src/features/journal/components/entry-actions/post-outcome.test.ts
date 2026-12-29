import { EJournalNoticeCode, EMissingAttachmentReason } from '@finny/shared';

import { createI18n } from '@/i18n';

import { getJournalNoticeTexts } from './post-outcome';

describe('getJournalNoticeTexts', () => {
  const tell = getJournalNoticeTexts.bind(null, createI18n('vi').getFixedT('vi', 'journal'));

  it('says why the entry lacks a file, a number that changed, then each split put back', () => {
    const texts = tell([
      {
        code: EJournalNoticeCode.MissingAttachment,
        params: { reasons: [EMissingAttachmentReason.DocumentType] },
      },
      {
        code: EJournalNoticeCode.DocumentNumberReassigned,
        params: { expectedNumber: 'PKT-2027-00007', assignedNumber: 'PKT-2027-00008' },
      },
      { code: EJournalNoticeCode.CashFlowSplitReset, lineNo: 2 },
    ]);

    expect(texts).toHaveLength(3);
    expect(texts[1]).toContain('PKT-2027-00008');
    expect(texts[2]).toBe(
      'Dòng 2 đổi số tiền, tài khoản hoặc đối tác đối ứng nên các phần chia chỉ tiêu lưu chuyển tiền đã bỏ, dòng quay về chỉ tiêu hệ thống tự gắn',
    );
  });

  it.each([
    ['2027', ', trong chu kỳ đánh số năm 2027'],
    ['2027-03', ', trong chu kỳ đánh số tháng 03/2027'],
    ['ALL', ''],
  ])(
    'names the entry of another partner that has the number typed, cycle %s',
    (cycleKey, cycle) => {
      const params = { documentNumber: '00000125', entryNumber: 'BT-2027-00007', cycleKey };

      expect(tell([{ code: EJournalNoticeCode.DocumentNumberRepeated, params }])).toEqual([
        `Số chứng từ 00000125 đã được dùng ở bút toán BT-2027-00007 của đối tác khác${cycle}. Hãy kiểm lại nếu nhập trùng`,
      ]);
    },
  );

  it('says nothing when there is nothing to tell', () => {
    expect(tell([])).toEqual([]);
  });
});
