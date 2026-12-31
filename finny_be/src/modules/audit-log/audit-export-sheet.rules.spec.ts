import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditScreen,
  EAuditSource,
} from '@finny/shared';
import {
  AUDIT_EXPORT_COLUMNS,
  composeExportFileName,
  composeExportHeadRows,
  composeExportRow,
  composeFilterLabels,
  IExportLine,
} from './audit-export-sheet.rules';

const LINE: IExportLine = {
  seq: 10245,
  occurredAt: new Date('2027-01-06T01:05:12Z'),
  companyName: 'Hoàn Long',
  actorName: 'Kế toán trưởng',
  action: EAuditAction.Update,
  module: EAuditModule.Fin03,
  objectType: EAuditObjectType.Partner,
  objectLabel: 'DT00125 Công ty TNHH Vật tư Minh An',
  before: { creditDays: 30 },
  after: { creditDays: 45 },
  areValuesHidden: false,
  ip: '113.190.25.14',
  userAgent: 'Chrome trên Windows',
  traceId: '7f3a9c21',
  source: EAuditSource.User,
};

describe('AUDIT_EXPORT_COLUMNS', () => {
  it('names the fourteen columns of the screen, the line number among them, no hash', () => {
    expect(AUDIT_EXPORT_COLUMNS).toEqual([
      'Thời điểm',
      'Số thứ tự',
      'Pháp nhân',
      'Người thao tác',
      'Thao tác',
      'Phân hệ',
      'Loại đối tượng',
      'Bản ghi bị tác động',
      'Giá trị trước',
      'Giá trị sau',
      'Địa chỉ IP',
      'Trình duyệt, thiết bị',
      'Mã truy vết',
      'Nguồn',
    ]);
  });
});

describe('composeExportRow', () => {
  it('writes a line as the screen shows it, the time in Viet Nam to the second', () => {
    expect(composeExportRow(LINE)).toEqual([
      '06/01/2027 08:05:12',
      10245,
      'Hoàn Long',
      'Kế toán trưởng',
      'Sửa',
      'Danh bạ đối tác',
      'Đối tác',
      'DT00125 Công ty TNHH Vật tư Minh An',
      'creditDays: 30',
      'creditDays: 45',
      '113.190.25.14',
      'Chrome trên Windows',
      '7f3a9c21',
      'Người dùng thao tác',
    ]);
  });

  it('says "Dùng chung" and "Hệ thống" for a line of no company and of no person', () => {
    const row = composeExportRow({ ...LINE, companyName: null, actorName: null });
    expect(row.slice(2, 4)).toEqual(['Dùng chung', 'Hệ thống']);
  });

  it('leaves both values empty on a line the exporter may not open (A2)', () => {
    const row = composeExportRow({ ...LINE, areValuesHidden: true });
    expect(row.slice(8, 10)).toEqual(['', '']);
    expect(row[7]).toBe('DT00125 Công ty TNHH Vật tư Minh An');
  });

  it('leaves the cells without a value empty: a login has no module, record or values', () => {
    const row = composeExportRow({
      ...LINE,
      action: EAuditAction.Login,
      module: null,
      objectType: EAuditObjectType.User,
      objectLabel: null,
      before: null,
      after: null,
      ip: null,
      traceId: null,
    });
    expect([row[5], row[7], row[8], row[9], row[10], row[12]]).toEqual(['', '', '', '', '', '']);
  });

  it('names the screen of an export line after "Màn hình"', () => {
    const row = composeExportRow({
      ...LINE,
      action: EAuditAction.Export,
      module: EAuditModule.Fin21,
      objectType: EAuditObjectType.Screen,
      objectLabel: null,
      before: null,
      after: { screen: EAuditScreen.AuditLog, rowCount: 8 },
    });
    expect(row[6]).toBe('Màn hình: Nhật ký truy cập');
  });

  it('keeps Excel from running what someone typed', () => {
    const row = composeExportRow({ ...LINE, objectLabel: '=HYPERLINK("x")', userAgent: '@x' });
    expect([row[7], row[11]]).toEqual([`'=HYPERLINK("x")`, `'@x`]);
  });
});

describe('composeExportHeadRows', () => {
  it('writes the filters, who exported, when, how many lines and their numbers above the table', () => {
    const rows = composeExportHeadRows({
      filters: [
        { label: 'Từ ngày', value: '06/01/2027' },
        { label: 'Phân hệ', value: 'Bút toán và sổ cái' },
      ],
      exportedBy: 'Kế toán trưởng',
      exportedAt: new Date('2027-01-12T17:30:00Z'),
      rowCount: 8,
      minSeq: 10201,
      maxSeq: 10245,
    });
    expect(rows).toEqual([
      ['Nhật ký truy cập'],
      ['Điều kiện lọc'],
      ['Từ ngày', '06/01/2027'],
      ['Phân hệ', 'Bút toán và sổ cái'],
      ['Người xuất', 'Kế toán trưởng'],
      ['Thời điểm xuất', '13/01/2027 00:30:00'],
      ['Số dòng', 8],
      ['Số thứ tự nhỏ nhất', 10201],
      ['Số thứ tự lớn nhất', 10245],
      [],
      [...AUDIT_EXPORT_COLUMNS],
    ]);
  });
});

describe('composeFilterLabels', () => {
  it('names each filter in use with what the screen shows for it', () => {
    expect(
      composeFilterLabels(
        {
          from: '2027-01-06',
          to: '2027-01-12',
          companyId: 'c1',
          actorId: 'u1',
          module: EAuditModule.Fin13,
          action: EAuditAction.Post,
          objectType: EAuditObjectType.JournalEntry,
          traceId: '7f3a9c21',
          subject: 'BT-2027',
          source: EAuditSource.Setup,
        },
        { companyName: 'Hoàn Long', actorName: 'Kế toán trưởng' },
      ),
    ).toEqual([
      { label: 'Từ ngày', value: '06/01/2027' },
      { label: 'Đến ngày', value: '12/01/2027' },
      { label: 'Pháp nhân', value: 'Hoàn Long' },
      { label: 'Người thao tác', value: 'Kế toán trưởng' },
      { label: 'Phân hệ', value: 'Bút toán và sổ cái' },
      { label: 'Thao tác', value: 'Ghi sổ' },
      { label: 'Loại đối tượng', value: 'Bút toán' },
      { label: 'Mã truy vết', value: '7f3a9c21' },
      { label: 'Bản ghi bị tác động', value: 'BT-2027' },
      { label: 'Nguồn', value: 'Cài đặt' },
    ]);
  });

  it('names the line number alone when one is asked for (filter 9)', () => {
    expect(composeFilterLabels({ seq: '00012', from: '2027-01-06', to: '2027-01-12' }, {})).toEqual(
      [{ label: 'Số thứ tự', value: '12' }],
    );
  });
});

describe('composeExportFileName', () => {
  it('names the days of the filter', () => {
    expect(composeExportFileName({ from: '2027-01-06', to: '2027-01-12' })).toBe(
      'Audit log 06-01-2027 to 12-01-2027.xlsx',
    );
  });

  it('names the line number when one is asked for', () => {
    expect(composeExportFileName({ seq: '10245', from: '2027-01-06', to: '2027-01-12' })).toBe(
      'Audit log no. 10245.xlsx',
    );
  });
});
