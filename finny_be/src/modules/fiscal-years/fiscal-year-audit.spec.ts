import { EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import {
  composeFirstPeriodMoveEntry,
  composeFiscalYearEntry,
  composeFiscalYearUpdateEntry,
} from './fiscal-year-audit';

const year = { id: 'fy-2025', companyId: 'hl' };
const values = {
  year: 2025,
  startDate: '2025-01-01',
  endDate: '2025-12-31',
  taxNoticeNo: null,
  taxNoticeDate: null,
  taxNoticeFileId: null,
  fsIssuedOn: null,
  fsFileId: null,
  firstPeriodStart: '2025-07-01',
  periodCount: 12,
};

describe('fiscal year audit lines (QT-62)', () => {
  it('H02: opening a year is one line "Thêm" with what was saved', () => {
    expect(composeFiscalYearEntry(EAuditAction.Create, year, null, values)).toEqual({
      action: EAuditAction.Create,
      module: EAuditModule.Fin02,
      objectType: EAuditObjectType.FiscalYear,
      objectId: 'fy-2025',
      companyId: 'hl',
      before: null,
      after: values,
    });
  });

  it('H07, H09: an edit is one line with the fields changed, before and after', () => {
    const after = { ...values, firstPeriodStart: '2025-04-01', fsIssuedOn: '2026-03-20' };

    expect(composeFiscalYearUpdateEntry(year, values, after)).toMatchObject({
      action: EAuditAction.Update,
      before: { firstPeriodStart: '2025-07-01', fsIssuedOn: null },
      after: { firstPeriodStart: '2025-04-01', fsIssuedOn: '2026-03-20' },
    });
  });

  it('nothing changed: no line', () => {
    expect(composeFiscalYearUpdateEntry(year, values, { ...values })).toBeNull();
  });

  it('H17 (issue #15): the first period moved by a deletion is a line "Sửa" of the company', () => {
    expect(composeFirstPeriodMoveEntry('hl', '2025-07-01', '2026-01-01')).toEqual({
      action: EAuditAction.Update,
      module: EAuditModule.Fin02,
      objectType: EAuditObjectType.Company,
      objectId: 'hl',
      companyId: 'hl',
      before: { firstPeriodStart: '2025-07-01' },
      after: { firstPeriodStart: '2026-01-01' },
    });
  });

  it('H12: the only year deleted leaves the company without a first period', () => {
    expect(composeFirstPeriodMoveEntry('hl', '2025-07-01', null)).toMatchObject({
      after: { firstPeriodStart: null },
    });
  });
});
