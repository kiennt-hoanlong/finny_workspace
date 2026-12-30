import { EPayrollImportStatus } from '@finny/shared';

import {
  formatImportFile,
  formatSalaryMonth,
  getPayrollImportState,
  isCatchUpMonth,
  parseSalaryMonth,
  PARTLY_POSTED,
} from './format';

describe('formatSalaryMonth', () => {
  it('writes a salary month as the books write the month of a period', () => {
    expect(formatSalaryMonth('2026-09')).toBe('09/2026');
    expect(formatSalaryMonth('2025-12')).toBe('12/2025');
  });
});

describe('parseSalaryMonth', () => {
  it('reads a month typed with or without its leading zero', () => {
    expect(parseSalaryMonth('09/2026')).toBe('2026-09');
    expect(parseSalaryMonth(' 9/2026 ')).toBe('2026-09');
    expect(parseSalaryMonth('12/2026')).toBe('2026-12');
  });

  it.each(['', '13/2026', '00/2026', '09/26', '2026-09', '09/2026/1', 'chín/2026'])(
    'takes "%s" for no month',
    (text) => {
      expect(parseSalaryMonth(text)).toBeNull();
    },
  );
});

describe('isCatchUpMonth', () => {
  const range = { from: '2025-07-01', to: '2026-12-31' };

  it('holds the first and the last month of the range', () => {
    expect(isCatchUpMonth('2025-07', range)).toBe(true);
    expect(isCatchUpMonth('2026-12', range)).toBe(true);
  });

  it('leaves out the months before and after it', () => {
    expect(isCatchUpMonth('2025-06', range)).toBe(false);
    expect(isCatchUpMonth('2027-01', range)).toBe(false);
  });
});

describe('formatImportFile', () => {
  it('says which file it was, and when it was uploaded in Việt Nam', () => {
    const createdAt = '2027-01-12T03:05:00.000Z';

    expect(formatImportFile({ fileName: 'luong-07-2025.xlsx', createdAt })).toEqual({
      fileName: 'luong-07-2025.xlsx',
      time: '10:05 12/01/2027',
    });
  });
});

describe('getPayrollImportState', () => {
  const { Draft, Posted, Cancelled } = EPayrollImportStatus;

  it.each([
    ['not posted yet', Draft, 16, Draft],
    ['posted with drafts left', Posted, 2, PARTLY_POSTED],
    ['posted as a whole', Posted, 0, Posted],
    ['cancelled', Cancelled, 0, Cancelled],
  ])('tells an import %s', (_case, status, draftCount, state) => {
    expect(getPayrollImportState({ status, draftCount })).toBe(state);
  });
});
