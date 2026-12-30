import { ECashFlowSkipReason } from '@finny/shared';

import { createI18n } from '@/i18n';
import { bulkAssignCashFlowResultFixture } from '@/test-utils';

import { composeBulkResult } from './bulk-result';

import type { ICashFlowSkippedLine, TCashFlowPeriod } from '@finny/shared';

const december: TCashFlowPeriod = {
  id: 'ap-2026-12',
  startDate: '2026-12-01',
  endDate: '2026-12-31',
  isLocked: true,
};

const lockedLine = (entryNo: number): ICashFlowSkippedLine => ({
  id: `cfl-${entryNo}`,
  reason: ECashFlowSkipReason.PeriodLocked,
  entryNumber: `BT-2026-${String(entryNo).padStart(5, '0')}`,
  period: december,
  changedByYou: false,
});

/** BT-2027-00014, changed by someone else while the box was open. */
const changedLine: ICashFlowSkippedLine = {
  id: 'cfl-2027-00014',
  reason: ECashFlowSkipReason.LineStale,
  entryNumber: 'BT-2027-00014',
  period: null,
  changedByYou: false,
};

const linesOf = (count: number) =>
  Array.from({ length: count }, (_line, index) => ({ id: `cfl-${index}`, version: 2 }));

describe('composeBulkResult', () => {
  const t = createI18n('vi').getFixedT('vi', 'cashFlow');

  it('tells how many lines were set when none was left (UC 4.14 bước 5)', () => {
    expect(composeBulkResult({ updated: linesOf(5), skipped: [] }, t)).toEqual({
      title: 'Đã gán chỉ tiêu cho 5 dòng',
      description: '',
    });
  });

  it('tells both figures and the entry of a locked period (5a)', () => {
    expect(composeBulkResult(bulkAssignCashFlowResultFixture, t)).toEqual({
      title: 'Đã gán chỉ tiêu cho 4 dòng. Bỏ qua 1 dòng của kỳ đã khóa',
      description: 'BT-2026-00110 thuộc kỳ 12/2026 đã khóa, giữ chỉ tiêu cũ',
    });
  });

  it('tells a line someone else has just changed (5b)', () => {
    expect(composeBulkResult({ updated: linesOf(4), skipped: [changedLine] }, t)).toEqual({
      title: 'Đã gán chỉ tiêu cho 4 dòng. Bỏ qua 1 dòng',
      description: 'BT-2027-00014 vừa được người khác sửa, giữ chỉ tiêu cũ',
    });
  });

  it('tells a line the user has just changed in another tab as their own change', () => {
    const skipped = [{ ...changedLine, changedByYou: true }];
    expect(composeBulkResult({ updated: linesOf(4), skipped }, t)).toEqual({
      title: 'Đã gán chỉ tiêu cho 4 dòng. Bỏ qua 1 dòng',
      description: 'BT-2027-00014 vừa được bạn sửa ở thẻ trình duyệt khác, giữ chỉ tiêu cũ',
    });
  });

  it('tells the lines left for both reasons in one sentence, then each entry (5b)', () => {
    const skipped = [lockedLine(110), changedLine];
    expect(composeBulkResult({ updated: linesOf(3), skipped }, t)).toEqual({
      title: 'Đã gán chỉ tiêu cho 3 dòng. Bỏ qua 2 dòng',
      description: [
        'BT-2026-00110 thuộc kỳ 12/2026 đã khóa, giữ chỉ tiêu cũ',
        'BT-2027-00014 vừa được người khác sửa, giữ chỉ tiêu cũ',
      ].join('\n'),
    });
  });

  it.each([
    [ECashFlowSkipReason.LineNotFound, 'Dòng tiền đã chọn không còn, bút toán vừa được sửa'],
    [
      ECashFlowSkipReason.EntryIsReversal,
      'BT-2027-00014 là bút toán đảo, hãy sửa chỉ tiêu ở bút toán gốc',
    ],
    [
      ECashFlowSkipReason.EntryNotPosted,
      'BT-2027-00014 đã bị hủy hoặc chưa ghi sổ, giữ chỉ tiêu cũ',
    ],
  ])('says why a line was left: %s', (reason, description) => {
    const entryNumber = reason === ECashFlowSkipReason.LineNotFound ? null : 'BT-2027-00014';
    const skipped = [{ ...changedLine, reason, entryNumber }];
    expect(composeBulkResult({ updated: [], skipped }, t)).toEqual({
      title: 'Đã gán chỉ tiêu cho 0 dòng. Bỏ qua 1 dòng',
      description,
    });
  });

  it('names an entry once, ten at most, and counts the others', () => {
    const entries = Array.from({ length: 12 }, (_entry, index) => lockedLine(110 + index));
    // Two lines of the first entry.
    const skipped = [lockedLine(110), ...entries];

    const { title, description } = composeBulkResult({ updated: [], skipped }, t);

    expect(title).toBe('Đã gán chỉ tiêu cho 0 dòng. Bỏ qua 13 dòng của kỳ đã khóa');
    const told = description.split('\n');
    expect(told).toHaveLength(11);
    expect(told.at(9)).toBe('BT-2026-00119 thuộc kỳ 12/2026 đã khóa, giữ chỉ tiêu cũ');
    expect(told.at(10)).toBe('Và 2 bút toán khác');
  });
});
