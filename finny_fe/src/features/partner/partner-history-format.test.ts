import {
  EPartnerHistoryAct,
  EPartnerHistoryField,
  EPartnerHistorySubject,
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  ERecordFileCategory,
} from '@finny/shared';

import { createI18n } from '@/i18n';
import { composePartnerHistoryChange, composePartnerHistoryEntry } from '@/test-utils';

import {
  formatComparedRecord,
  formatHistoryComparison,
  formatHistorySummary,
} from './partner-history-format';

import type { IPartnerHistoryEntry } from '@finny/shared';

const i18n = createI18n('vi');
const t = i18n.getFixedT('vi', 'partner');
const tCommon = i18n.getFixedT('vi', 'common');

const change = composePartnerHistoryChange;
const summarize = (overrides: Partial<IPartnerHistoryEntry>): string =>
  formatHistorySummary(composePartnerHistoryEntry(overrides), t, tCommon);

const { AttachFile, Create, Delete, Merge, Update, UpdateFile } = EPartnerHistoryAct;
const { Alias, Attachment, BankAccount, CompanySetting } = EPartnerHistorySubject;

describe('formatHistorySummary', () => {
  it('writes each field with its value before and after (UC 4.3 step 3, check 2)', () => {
    expect(summarize({ changes: [change(EPartnerHistoryField.Code, 'DT00125', 'DT00125A')] })).toBe(
      'Mã: DT00125 thành DT00125A',
    );
    expect(
      summarize({
        changes: [
          change(EPartnerHistoryField.Address, 'Số 8 Láng Hạ', 'Số 12 Láng Hạ'),
          change(EPartnerHistoryField.DefaultPayableCreditDays, null, '45'),
          change(EPartnerHistoryField.Note, 'Chỉ nhận chuyển khoản', null),
        ],
      }),
    ).toBe(
      'Địa chỉ: Số 8 Láng Hạ thành Số 12 Láng Hạ; ' +
        'Số ngày được nợ mặc định phải trả: trống thành 45; ' +
        'Ghi chú: Chỉ nhận chuyển khoản thành trống',
    );
  });

  it.each<[EPartnerHistoryField, string | boolean, string | boolean, string]>([
    [
      EPartnerHistoryField.Kind,
      EPartnerKind.Organization,
      EPartnerKind.Individual,
      'Loại đối tác: Tổ chức thành Cá nhân',
    ],
    [
      EPartnerHistoryField.Status,
      EPartnerStatus.Active,
      EPartnerStatus.Inactive,
      'Trạng thái: Đang dùng thành Ngừng dùng',
    ],
    [EPartnerHistoryField.IsForeign, false, true, 'Nước ngoài: Không thành Có'],
    [
      EPartnerHistoryField.IdentityNo,
      '********2345',
      '********6789',
      'Số giấy tờ: ********2345 thành ********6789',
    ],
  ])('writes %s in the words of the page', (field, before, after, text) => {
    expect(summarize({ changes: [change(field, before, after)] })).toBe(text);
  });

  it('says which old code went, as it only ever goes (step 7)', () => {
    expect(summarize({ changes: [change(EPartnerHistoryField.OldCode, 'DT00131', null)] })).toBe(
      'Mã cũ: bỏ DT00131',
    );
  });

  it('names the company of a setting beside each of its fields (check 1)', () => {
    expect(
      summarize({
        subject: CompanySetting,
        companyName: 'Mindra',
        changes: [
          change(EPartnerHistoryField.CreditLimit, null, '500000000'),
          change(EPartnerHistoryField.PayableCreditDays, '30', '45'),
        ],
      }),
    ).toBe(
      'Hạn mức công nợ tại Mindra: trống thành 500.000.000; ' +
        'Số ngày được nợ phải trả tại Mindra: 30 thành 45',
    );
  });

  it('keeps the values of a company the user may not see to themselves (check 6)', () => {
    expect(summarize({ subject: CompanySetting, companyName: 'Hoàn Long', changes: null })).toBe(
      'Thiết lập theo pháp nhân tại Hoàn Long · Bạn không có quyền xem số liệu của phân hệ này. ' +
        'Hãy nhờ người có quyền Xem ở phân hệ đó xem giúp',
    );
  });

  it('names a record added to the partner or taken off it (check 1)', () => {
    const alias = 'Cty Thiết bị An Phú';
    const added = [change(EPartnerHistoryField.Alias, null, alias)];
    expect(summarize({ act: Create, subject: Alias, subjectName: alias, changes: added })).toBe(
      'Tên gọi khác: Cty Thiết bị An Phú',
    );
    const removed = [change(EPartnerHistoryField.Alias, alias, null)];
    expect(summarize({ act: Delete, subject: Alias, subjectName: alias, changes: removed })).toBe(
      'Tên gọi khác: Cty Thiết bị An Phú',
    );
  });

  it('names a file attached or taken off, and says what an edit of it changed', () => {
    const file = { subject: Attachment, subjectName: 'GiayPhepKD-MinhAn.pdf' };
    const { BusinessLicense, Other } = ERecordFileCategory;
    const attached = [
      change(EPartnerHistoryField.FileName, null, 'GiayPhepKD-MinhAn.pdf'),
      change(EPartnerHistoryField.FileCategory, null, Other),
    ];

    expect(summarize({ ...file, act: AttachFile, changes: attached })).toBe(
      'Tệp đính kèm: GiayPhepKD-MinhAn.pdf',
    );
    expect(
      summarize({
        ...file,
        act: UpdateFile,
        changes: [change(EPartnerHistoryField.FileCategory, Other, BusinessLicense)],
      }),
    ).toBe('Tệp đính kèm: GiayPhepKD-MinhAn.pdf · Loại hồ sơ: Khác thành Giấy phép kinh doanh');
  });

  it('names the bank account an edit was on', () => {
    expect(
      summarize({
        act: Update,
        subject: BankAccount,
        subjectName: '********7890',
        changes: [change(EPartnerHistoryField.IsActive, true, false)],
      }),
    ).toBe('Tài khoản ngân hàng ********7890 · Trạng thái: Đang dùng thành Ngừng dùng');
  });

  it('says how the partner came into the directory, by which import if one added it', () => {
    const manual = [change(EPartnerHistoryField.Source, null, EPartnerSource.Manual)];
    expect(summarize({ act: Create, changes: manual })).toBe('Thêm đối tác, nguồn Nhập tay');
    const excel = [change(EPartnerHistoryField.Source, null, EPartnerSource.Excel)];
    expect(summarize({ act: Create, importName: 'DanhBaDoiTac-MISA.xlsx', changes: excel })).toBe(
      'Thêm đối tác, nguồn Nhập Excel (DanhBaDoiTac-MISA.xlsx)',
    );
  });

  it('says which partner a merge took in, and on the page of that one where it went', () => {
    const takenIn = [
      change(EPartnerHistoryField.MergedPartner, null, 'DT00131 Cty Minh An'),
      change(EPartnerHistoryField.VerificationNote, null, 'Đã gọi xác minh'),
    ];
    expect(summarize({ act: Merge, changes: takenIn })).toBe(
      'Gộp DT00131 Cty Minh An vào đối tác này',
    );
    const wentInto = [
      change(EPartnerHistoryField.Status, EPartnerStatus.Active, EPartnerStatus.Merged),
      change(EPartnerHistoryField.MergedInto, null, 'DT00125 Công ty TNHH Vật tư Minh An'),
    ];
    expect(summarize({ act: Merge, changes: wentInto })).toBe(
      'Gộp vào DT00125 Công ty TNHH Vật tư Minh An',
    );
  });
});

describe('formatComparedRecord', () => {
  const nameRecord = (overrides: Partial<IPartnerHistoryEntry> = {}): string | null =>
    formatComparedRecord(composePartnerHistoryEntry(overrides), t);

  it('names the record of the page a change was on, and none for the partner itself', () => {
    expect(nameRecord()).toBeNull();
    expect(nameRecord({ subject: Alias, subjectName: 'Cty An Phú' })).toBe(
      'Tên gọi khác: Cty An Phú',
    );
    // The log no longer has the number of an account deleted long ago.
    expect(nameRecord({ subject: BankAccount })).toBe('Tài khoản ngân hàng');
  });

  it('leaves the company of a setting to its fields, unless their values are hidden', () => {
    const setting = { subject: CompanySetting, companyName: 'Mindra' };

    expect(nameRecord({ ...setting, changes: [] })).toBeNull();
    expect(nameRecord({ ...setting, changes: null })).toBe('Thiết lập theo pháp nhân tại Mindra');
  });
});

describe('formatHistoryComparison', () => {
  const ofPartner = { companyName: null };

  it('says at which company a field of a setting is (Figma 3427:693444)', () => {
    const [line] = formatHistoryComparison(
      { companyName: 'Mindra' },
      [change(EPartnerHistoryField.PayableCreditDays, '30', '45')],
      t,
    );

    expect(line?.label).toBe('Số ngày được nợ phải trả tại Mindra');
  });

  it('gives a line per field, "—" for the side that is empty', () => {
    const lines = formatHistoryComparison(
      ofPartner,
      [
        change(EPartnerHistoryField.Phone, null, '0243 110 4010'),
        change(EPartnerHistoryField.IsDefault, true, false),
      ],
      t,
    );

    expect(lines.map(({ label, before, after }) => [label, before, after])).toEqual([
      ['Điện thoại', '—', '0243 110 4010'],
      ['Mặc định', 'Có', 'Không'],
    ]);
  });

  it('has a name for every field the API may send', () => {
    const lines = formatHistoryComparison(
      ofPartner,
      Object.values(EPartnerHistoryField).map((field) => change(field, null, null)),
      t,
    );

    const labels = lines.map(({ label }) => label);
    expect(labels.filter((label) => /[._]/.test(label) || label === '')).toEqual([]);
  });
});
