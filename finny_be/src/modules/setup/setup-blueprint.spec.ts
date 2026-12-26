import { DEPARTMENTS } from './setup-blueprint';

describe('DEPARTMENTS (FIN-01 QT-47.2)', () => {
  it('names each preloaded department and its head as QT-47.2 a and b say', () => {
    expect(DEPARTMENTS.map(({ company, name, head }) => [company, name, head])).toEqual([
      ['hoanLong', 'Ban Tổng giám đốc', null],
      ['hoanLong', 'Bộ phận Kế toán', 'chiefAccountant'],
      ['hoanLong', 'Bộ phận Nhân sự', 'hrHead'],
      ['hoanLong', 'Bộ phận Kinh doanh', 'salesHead'],
      ['mindra', 'Ban Giám đốc', null],
      ['mindra', 'Bộ phận Chiến lược', 'strategyHead'],
      ['mindra', 'Bộ phận Phát triển', 'administrator'],
      ['mindra', 'Bộ phận QC', 'qcHead'],
    ]);
  });

  it('marks the HR department of Hoàn Long only (QT-47.2 a, QT-17 h, H73)', () => {
    expect(
      DEPARTMENTS.filter(({ isHrDepartment }) => isHrDepartment).map(({ company, name }) => [
        company,
        name,
      ]),
    ).toEqual([['hoanLong', 'Bộ phận Nhân sự']]);
  });
});
