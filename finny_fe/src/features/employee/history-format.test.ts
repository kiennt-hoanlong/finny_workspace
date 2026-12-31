import { ERecordHistoryChange, ERecordHistoryField } from '@finny/shared';
import { describe, expect, it } from 'vitest';

import { createI18n } from '@/i18n';
import { composeHistoryChange } from '@/test-utils';

import { formatEmployeeHistoryEntry } from './history-format';

const t = createI18n('vi').getFixedT('vi', 'employee');

describe('formatEmployeeHistoryEntry', () => {
  it.each([
    [ERecordHistoryField.HireDate, 'Ngày vào làm'],
    [ERecordHistoryField.ResignationDate, 'Ngày nghỉ việc'],
    [ERecordHistoryField.RehireDate, 'Ngày làm việc lại'],
  ])('writes the day of %s as dd/mm/yyyy, an empty one as nothing', (field, change) => {
    const entry = composeHistoryChange({
      change: ERecordHistoryChange.Updated,
      field,
      after: '2026-12-31',
    });
    expect(formatEmployeeHistoryEntry(entry, t)).toEqual({
      change,
      before: '',
      after: '31/12/2026',
    });
  });

  it('names a change of the code (H103)', () => {
    const entry = composeHistoryChange({
      change: ERecordHistoryChange.Updated,
      field: ERecordHistoryField.Code,
      before: 'NV012',
      after: 'NV99',
    });
    expect(formatEmployeeHistoryEntry(entry, t)).toEqual({
      change: 'Mã nhân viên',
      before: 'NV012',
      after: 'NV99',
    });
  });

  it('leaves a masked number and a text as they come', () => {
    const entry = composeHistoryChange({
      change: ERecordHistoryChange.Updated,
      field: ERecordHistoryField.CitizenId,
      before: '•••• 2345',
      after: '•••• 6789',
    });
    expect(formatEmployeeHistoryEntry(entry, t)).toEqual({
      change: 'Số CCCD',
      before: '•••• 2345',
      after: '•••• 6789',
    });
  });
});
