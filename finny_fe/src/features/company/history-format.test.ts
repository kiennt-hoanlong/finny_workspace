import { ERecordHistoryChange, ERecordHistoryField } from '@finny/shared';
import { describe, expect, it } from 'vitest';

import { createI18n } from '@/i18n';
import { composeHistoryChange } from '@/test-utils';

import { formatCompanyHistoryEntry } from './history-format';

const t = createI18n('vi').getFixedT('vi', 'company');

describe('formatCompanyHistoryEntry', () => {
  it.each([
    [ERecordHistoryField.Name, 'Đổi tên'],
    [ERecordHistoryField.ShortName, 'Đổi tên viết tắt'],
    [ERecordHistoryField.TaxCode, 'Đổi mã số thuế'],
    [ERecordHistoryField.Address, 'Đổi địa chỉ'],
    [ERecordHistoryField.Parent, 'Đổi công ty mẹ'],
    [ERecordHistoryField.ChiefAccountant, 'Đổi kế toán trưởng'],
    [ERecordHistoryField.LegalRepresentative, 'Đổi người đại diện theo pháp luật'],
  ])('names a change of %s, an empty value as "(chưa có)"', (field, change) => {
    const entry = composeHistoryChange({ change: ERecordHistoryChange.Updated, field, after: 'X' });
    expect(formatCompanyHistoryEntry(entry, t)).toEqual({
      change,
      before: '(chưa có)',
      after: 'X',
    });
  });

  it('writes the dual role mark as yes or no', () => {
    const entry = composeHistoryChange({
      change: ERecordHistoryChange.Updated,
      field: ERecordHistoryField.DualRoleAllowed,
      before: false,
      after: true,
    });
    expect(formatCompanyHistoryEntry(entry, t)).toEqual({
      change: 'Đánh dấu Được kiêm nhiệm',
      before: 'Không',
      after: 'Có',
    });
  });

  it('writes an ownership ratio as a percentage', () => {
    const entry = composeHistoryChange({
      change: ERecordHistoryChange.Updated,
      field: ERecordHistoryField.OwnershipRatio,
      before: '90.00',
      after: '92.00',
    });
    expect(formatCompanyHistoryEntry(entry, t)).toEqual({
      change: 'Đổi tỷ lệ sở hữu',
      before: '90,00%',
      after: '92,00%',
    });
  });

  it.each([
    [ERecordHistoryChange.Created, 'Thêm pháp nhân'],
    [ERecordHistoryChange.Deactivated, 'Ngừng hoạt động'],
    [ERecordHistoryChange.Reactivated, 'Hoạt động lại'],
    [ERecordHistoryChange.EvidenceUploaded, 'Tải tệp căn cứ'],
  ])('names %s, with nothing before', (change, text) => {
    expect(formatCompanyHistoryEntry(composeHistoryChange({ change }), t)).toEqual({
      change: text,
      before: '',
      after: '',
    });
  });
});
