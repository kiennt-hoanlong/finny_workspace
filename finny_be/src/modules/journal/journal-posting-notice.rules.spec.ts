import { EJournalNoticeCode, EManualEntryControl, EMissingAttachmentReason } from '@finny/shared';
import { composeAttachmentNotices, composeNumberNotices } from './journal-posting-notice.rules';

describe('composeNumberNotices (UC 4.4 5c)', () => {
  it('tells of a number someone else took, and of nothing else', () => {
    expect(composeNumberNotices('PKT-2027-00004', 'PKT-2027-00005')).toEqual([
      {
        code: EJournalNoticeCode.DocumentNumberReassigned,
        params: { expectedNumber: 'PKT-2027-00004', assignedNumber: 'PKT-2027-00005' },
      },
    ]);
    expect(composeNumberNotices('PKT-2027-00004', 'PKT-2027-00004')).toEqual([]);
    expect(composeNumberNotices(null, 'PKT-2027-00004')).toEqual([]);
  });
});

describe('composeAttachmentNotices (UC 4.4 steps 7a to 7c)', () => {
  const { DocumentType, SensitiveAccount } = EMissingAttachmentReason;
  const accounts = new Map([
    ['a-112', { code: '112', manualControl: EManualEntryControl.Sensitive }],
    ['a-331', { code: '331', manualControl: EManualEntryControl.Free }],
  ]);
  const entry = { lines: [{ accountId: 'a-331' }, { accountId: 'a-112' }, { accountId: 'a-112' }] };

  it('names the accounts only when they are why a file is asked for', () => {
    expect(composeAttachmentNotices([DocumentType, SensitiveAccount], entry, accounts)).toEqual([
      {
        code: EJournalNoticeCode.MissingAttachment,
        params: { reasons: [DocumentType, SensitiveAccount], accountCodes: ['112'] },
      },
    ]);
    expect(composeAttachmentNotices([DocumentType], entry, accounts)).toEqual([
      {
        code: EJournalNoticeCode.MissingAttachment,
        params: { reasons: [DocumentType], accountCodes: [] },
      },
    ]);
    expect(composeAttachmentNotices([], entry, accounts)).toEqual([]);
  });
});
