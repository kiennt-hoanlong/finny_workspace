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
});

describe('composeBulkResult', () => {
  const t = createI18n('vi').getFixedT('vi', 'cashFlow');

  it('tells both figures and the entry of a locked period (UC 4.14, 5a)', () => {
    expect(composeBulkResult(bulkAssignCashFlowResultFixture, t)).toBe(
      'Đã gán chỉ tiêu cho 4 dòng. Bỏ qua 1 dòng của kỳ đã khóa. BT-2026-00110 thuộc kỳ 12/2026 đã khóa, giữ chỉ tiêu cũ.',
    );
  });

  it('names three entries of a locked period at most, and each other reason once', () => {
    const skipped = [
      ...[110, 111, 112, 113, 114].map(lockedLine),
      { id: 'cfl-gone', reason: ECashFlowSkipReason.LineNotFound, entryNumber: null, period: null },
    ];
    expect(composeBulkResult({ updated: [], skipped }, t)).toBe(
      [
        'Đã gán chỉ tiêu cho 0 dòng',
        'Bỏ qua 5 dòng của kỳ đã khóa',
        'Bỏ qua 1 dòng không còn',
        'BT-2026-00110 thuộc kỳ 12/2026 đã khóa, giữ chỉ tiêu cũ',
        'BT-2026-00111 thuộc kỳ 12/2026 đã khóa, giữ chỉ tiêu cũ',
        'BT-2026-00112 thuộc kỳ 12/2026 đã khóa, giữ chỉ tiêu cũ',
        'Và 2 dòng khác của kỳ đã khóa.',
      ].join('. '),
    );
  });
});
