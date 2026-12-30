import { EJournalBlockerCode, EJournalIssueSeverity } from '@finny/shared';

import { formatJournalIssue } from '@/features/journal';
import { createI18n } from '@/i18n';
import { journalAmendBlockerFixtures } from '@/test-utils';

import { formatCorrectionBlocker } from './correction-blocker-text';

import type { IJournalIssue } from '@finny/shared';

const i18n = createI18n('vi');
const tell = (issue: IJournalIssue): string | null =>
  formatCorrectionBlocker(i18n.getFixedT('vi', 'journalAmend'), issue, {
    correction: 'cancel',
    entryNumber: 'BT-2027-00006',
  });

describe('formatCorrectionBlocker', () => {
  it('names the entry whose number the original would come back to (UC 4.5, 1d)', () => {
    expect(tell(journalAmendBlockerFixtures.originalNumberTaken)).toBe(
      'Số chứng từ PKT-2027-00005 của bút toán gốc BT-2027-00005 đã được dùng ở bút toán BT-2027-00009 nên không hủy được bút toán đảo. Hãy hủy bút toán BT-2027-00009 rồi hủy lại bút toán đảo',
    );
  });

  it('names the payroll import the original left the books with (UC 4.5, 1d)', () => {
    expect(tell(journalAmendBlockerFixtures.originalImportCancelled)).toBe(
      'Bút toán gốc BT-2025-00001 thuộc lần nhập lương tháng 07/2025 đã hủy nên không hủy được bút toán đảo. Hãy nhập lại tệp lương tháng 07/2025 nếu cần ghi lại',
    );
  });

  it('names the file of entries the original left the books with (UC 4.17, 7a)', () => {
    expect(tell(journalAmendBlockerFixtures.originalEntryImportCancelled)).toBe(
      'Bút toán gốc BT-2025-00010 thuộc lần nhập tệp so-nhat-ky-chung-07-2025.xlsx đã hủy nên không hủy được bút toán đảo. Hãy nhập lại tệp nếu cần ghi lại',
    );
  });

  it('says that the original would pay somebody twice for a month (UC 4.16, 2i)', () => {
    const { originalPaidAgain } = journalAmendBlockerFixtures;
    expect(tell(originalPaidAgain)).toBe(
      'Nhân viên của bút toán gốc BT-2025-00001 đã có lương tháng 07/2025 ở bút toán BT-2025-00004 nên không hủy được bút toán đảo. Hãy hủy bút toán BT-2025-00004 rồi hủy lại bút toán đảo',
    );
    const params = { ...originalPaidAgain.params, holderNumber: null };
    expect(tell({ ...originalPaidAgain, params })).toBe(
      'Nhân viên của bút toán gốc BT-2025-00001 đã có lương tháng 07/2025 ở bút toán nháp ngày 31/07/2025 nên không hủy được bút toán đảo. Hãy xóa bút toán nháp đó rồi hủy lại bút toán đảo',
    );
  });

  it('leaves no code without a sentence, here or among those of any entry', () => {
    const t = i18n.getFixedT('vi', 'journal');
    const silent = Object.values(EJournalBlockerCode).filter((code) => {
      const issue: IJournalIssue = { code, severity: EJournalIssueSeverity.Error };
      return (tell(issue) ?? formatJournalIssue(t, issue)) === null;
    });

    expect(silent).toEqual([]);
  });
});
