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
});
