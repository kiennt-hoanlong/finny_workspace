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

  it('says nothing when there is nothing to tell', () => {
    expect(tell([])).toEqual([]);
  });
});
