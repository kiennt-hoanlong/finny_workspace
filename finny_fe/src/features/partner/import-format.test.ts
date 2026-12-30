import {
  EPartnerImportAccountFault,
  EPartnerImportColumn,
  EPartnerImportRowReason,
  EPartnerImportRowResult,
  EPartnerImportSource,
  EPartnerImportStatus,
  EPartnerKind,
  parsePartnerImportFlag,
  parsePartnerImportKind,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_GROUPS_MAX,
} from '@finny/shared';

import { createI18n } from '@/i18n';
import {
  partnerImportFailedFixture,
  partnerImportFixture,
  partnerImportPendingRowFixture,
  partnerImportPendingRowPageFixture,
} from '@/test-utils';

import {
  formatPartnerImportAccountNote,
  formatPartnerImportFileProblem,
  formatPartnerImportPendingMeta,
  formatPartnerImportPendingTitle,
  formatPartnerImportReason,
  formatPartnerImportRowTitle,
  formatPartnerImportSuggestions,
  getPartnerImportName,
  hasPartnerImportErrorFile,
} from './import-format';

const MEGABYTE = 1024 * 1024;

const t = createI18n('vi').getFixedT('vi', 'partner');
const tEn = createI18n('en').getFixedT('en', 'partner');

const [pendingRow] = partnerImportPendingRowPageFixture.items;
const syncRun = {
  id: 'pi-3',
  source: EPartnerImportSource.Sync,
  fileName: null,
  externalSystem: 'Lark',
  createdAt: '2027-01-12T03:30:00.000Z',
};

describe('formatPartnerImportReason', () => {
  it('names the column at fault in the sentence of UC 4.2', () => {
    expect(
      formatPartnerImportReason(
        {
          result: EPartnerImportRowResult.Error,
          reason: {
            code: EPartnerImportRowReason.Required,
            column: EPartnerImportColumn.Name,
            value: null,
          },
        },
        t,
      ),
    ).toBe('Chưa nhập Tên đối tác. Hãy nhập Tên đối tác');
  });

  it.each([
    [EPartnerImportColumn.Kind, 'Loại đối tác'],
    [EPartnerImportColumn.BankShortName, 'Ngân hàng'],
  ])('asks to choose %s, which takes a value of a list (MSG-CHUNG-15)', (column, label) => {
    expect(
      formatPartnerImportReason(
        {
          result: EPartnerImportRowResult.Error,
          reason: {
            code: EPartnerImportRowReason.Required,
            column,
            value: null,
          },
        },
        t,
      ),
    ).toBe(`Chưa chọn ${label}. Hãy chọn ${label}`);
  });

  it('names the group that is missing from the catalog', () => {
    expect(
      formatPartnerImportReason(
        {
          result: EPartnerImportRowResult.Error,
          reason: {
            code: EPartnerImportRowReason.GroupNotFound,
            column: EPartnerImportColumn.GroupCodes,
            value: 'VT9',
          },
        },
        t,
      ),
    ).toBe('Nhóm đối tác VT9 chưa có trong danh mục. Hãy thêm nhóm trước khi nhập');
  });

  it('names a group that takes no new partner, and the most groups a row may name', () => {
    const errorOf = (code: EPartnerImportRowReason, value: string | null) =>
      formatPartnerImportReason(
        { result: EPartnerImportRowResult.Error, reason: { code, column: null, value } },
        t,
      );

    expect(errorOf(EPartnerImportRowReason.GroupInactive, 'VT')).toBe(
      'Nhóm đối tác VT đang ngừng dùng. Hãy ghi nhóm khác hoặc dùng lại nhóm trước khi nhập',
    );
    expect(errorOf(EPartnerImportRowReason.TooManyGroups, null)).toBe(
      `Dòng ghi quá ${PARTNER_GROUPS_MAX} nhóm. Hãy bớt còn tối đa ${PARTNER_GROUPS_MAX} nhóm`,
    );
    expect(errorOf(EPartnerImportRowReason.CodeTooLong, null)).toBe(
      `Mã đối tác tối đa ${PARTNER_CODE_MAX_LENGTH} ký tự. Hãy rút gọn`,
    );
  });

  it('gives the limit of a column too long, as the guide sheet does', () => {
    expect(
      formatPartnerImportReason(
        {
          result: EPartnerImportRowResult.Error,
          reason: {
            code: EPartnerImportRowReason.TooLong,
            column: EPartnerImportColumn.Address,
            value: null,
          },
        },
        t,
      ),
    ).toBe('Địa chỉ tối đa 500 ký tự. Hãy rút gọn');
  });

  it('quotes the reason a user gave to skip a row', () => {
    expect(
      formatPartnerImportReason(
        {
          result: EPartnerImportRowResult.Skipped,
          reason: {
            code: EPartnerImportRowReason.SkippedByUser,
            column: null,
            value: 'Đã ngừng giao dịch',
          },
        },
        t,
      ),
    ).toBe('Người dùng bỏ qua: Đã ngừng giao dịch');
  });

  it('says a row a failed import never reached was not imported', () => {
    expect(formatPartnerImportReason({ result: null, reason: null }, t)).toBe(
      'Chưa nhập: lượt nhập dừng trước dòng này',
    );
  });

  it('gives no reason for a row that was imported', () => {
    expect(
      formatPartnerImportReason({ result: EPartnerImportRowResult.Imported, reason: null }, t),
    ).toBe('');
  });
});

describe('formatPartnerImportAccountNote', () => {
  it('says why the account was not added, and where to add it (UC 4.6 step 5)', () => {
    const { BankNotFound, InvalidAccountNo, Missing, TooLong } = EPartnerImportAccountFault;
    const { BankShortName, BankAccountNo, BankAccountHolder, BankBranch } = EPartnerImportColumn;
    const NEXT = 'Hãy thêm tài khoản ở trang chi tiết đối tác';

    expect(
      [
        { fault: BankNotFound, column: BankShortName },
        { fault: InvalidAccountNo, column: BankAccountNo },
        { fault: Missing, column: BankShortName },
        { fault: Missing, column: BankAccountNo },
        { fault: Missing, column: BankAccountHolder },
        { fault: TooLong, column: BankAccountHolder },
        { fault: TooLong, column: BankBranch },
      ].map((note) => formatPartnerImportAccountNote(note, t)),
    ).toEqual([
      `Chưa thêm tài khoản: ngân hàng không có trong danh mục. ${NEXT}`,
      `Chưa thêm tài khoản: số tài khoản chỉ gồm chữ không dấu và chữ số, tối đa 34 ký tự. ${NEXT}`,
      `Chưa thêm tài khoản: thiếu Ngân hàng. ${NEXT}`,
      `Chưa thêm tài khoản: thiếu Số tài khoản. ${NEXT}`,
      `Chưa thêm tài khoản: thiếu Chủ tài khoản. ${NEXT}`,
      `Chưa thêm tài khoản: Chủ tài khoản tối đa 255 ký tự. ${NEXT}`,
      `Chưa thêm tài khoản: Chi nhánh tối đa 255 ký tự. ${NEXT}`,
    ]);
  });
});

describe('formatPartnerImportSuggestions', () => {
  it('names the partner the row looks like, and counts the others', () => {
    const [minhAn] = partnerImportPendingRowFixture.suggestions;
    if (!minhAn) throw new Error('The fixture has a suggestion');
    const other = { ...minhAn, partner: { ...minhAn.partner, code: 'DT00140', name: 'Minh An 2' } };
    expect(formatPartnerImportSuggestions([minhAn], t)).toBe('DT00125 Công ty TNHH Vật tư Minh An');
    expect(formatPartnerImportSuggestions([minhAn, other], t)).toBe(
      'DT00125 Công ty TNHH Vật tư Minh An và 1 đối tác khác',
    );
    expect(formatPartnerImportSuggestions([], t)).toBe('');
  });
});

describe('formatPartnerImportRowTitle', () => {
  it('leaves out what the file did not give', () => {
    expect(
      formatPartnerImportRowTitle({ rowNumber: 4, cells: { code: 'DT00125', name: 'Minh An' } }, t),
    ).toBe('Dòng 4 · DT00125 Minh An');
    expect(formatPartnerImportRowTitle({ rowNumber: 3, cells: { code: 'DT00128' } }, t)).toBe(
      'Dòng 3 · DT00128',
    );
    expect(formatPartnerImportRowTitle({ rowNumber: 7, cells: {} }, t)).toBe('Dòng 7');
  });
});

describe('a row waiting for a choice', () => {
  it('is headed by its row and its import, in Vietnam time (design 4.6, step 4)', () => {
    if (!pendingRow) throw new Error('The fixture has a pending row');
    expect(formatPartnerImportPendingTitle(pendingRow.rowNumber, pendingRow.import, t)).toBe(
      'Dòng 5, lượt nhập DanhBaDoiTac-MISA.xlsx (Excel, 05/01/2027 09:00)',
    );
    expect(formatPartnerImportPendingTitle(3, syncRun, t)).toBe(
      'Dòng 3, lượt đồng bộ Lark (Đồng bộ, 12/01/2027 10:30)',
    );
  });

  it('gives the code it carries and the roles the file gave it', () => {
    if (!pendingRow) throw new Error('The fixture has a pending row');
    expect(formatPartnerImportPendingMeta(pendingRow, t)).toBe(
      'Mã trong tệp DT00131 · Nhà cung cấp',
    );
    expect(formatPartnerImportPendingMeta({ cells: { code: 'KH-0087' }, import: syncRun }, t)).toBe(
      'Mã bên Lark KH-0087',
    );
    expect(
      formatPartnerImportPendingMeta(
        { cells: { isCustomer: 'x', isSupplier: 'Có' }, import: pendingRow.import },
        t,
      ),
    ).toBe('Khách hàng, Nhà cung cấp');
  });
});

describe('the state of an import', () => {
  it('is named after its file, or the system a sync run read', () => {
    expect(getPartnerImportName(partnerImportFixture)).toBe('DanhBaDoiTac-MISA.xlsx');
    expect(getPartnerImportName(syncRun)).toBe('Lark');
  });

  it('has an error file when a row is in error or the import stopped', () => {
    expect(hasPartnerImportErrorFile(partnerImportFixture)).toBe(true);
    expect(hasPartnerImportErrorFile({ ...partnerImportFixture, errorCount: 0 })).toBe(false);
    expect(hasPartnerImportErrorFile(partnerImportFailedFixture)).toBe(true);
  });

  it('has no error file while it runs: the file would miss the rows not read yet', () => {
    [EPartnerImportStatus.Pending, EPartnerImportStatus.Processing].forEach((status) => {
      expect(hasPartnerImportErrorFile({ ...partnerImportFixture, status, errorCount: 2 })).toBe(
        false,
      );
    });
  });

  it('has no error file for a sync run, corrected in the other system', () => {
    expect(
      hasPartnerImportErrorFile({
        source: EPartnerImportSource.Sync,
        status: EPartnerImportStatus.Completed,
        errorCount: 2,
      }),
    ).toBe(false);
  });
});

describe('why a file was not sent', () => {
  it('names the rows of a file with too many (2b)', () => {
    expect(
      formatPartnerImportFileProblem({ file: null, problem: 'tooManyRows', rows: 5200 }, t),
    ).toBe('Tệp có 5.200 dòng, tối đa 5.000 dòng. Hãy chia thành nhiều tệp, mỗi tệp một lần nhập');
  });

  it.each([
    [6 * MEGABYTE, '6'],
    [Math.floor(5.3 * MEGABYTE), '5,3'],
    // Just over the limit: never "nặng 5 MB, tối đa 5 MB".
    [5 * MEGABYTE + 1, '5,1'],
  ])('names the size of a file of %d bytes, too heavy (2b)', (bytes, megabytes) => {
    expect(formatPartnerImportFileProblem({ file: null, problem: 'tooHeavy', bytes }, t)).toBe(
      `Tệp nặng ${megabytes} MB, tối đa 5 MB. Hãy chia thành nhiều tệp, mỗi tệp một lần nhập`,
    );
  });

  it('asks for a partner in a file without any (2c)', () => {
    expect(formatPartnerImportFileProblem({ file: null, problem: 'noRows' }, t)).toBe(
      'Tệp không có dòng dữ liệu nào. Hãy nhập ít nhất một đối tác',
    );
  });

  it('sends the user to the cell Excel changed, by its address and its column', () => {
    expect(
      formatPartnerImportFileProblem(
        {
          file: null,
          problem: 'numberCell',
          column: EPartnerImportColumn.TaxCode,
          cell: 'D7',
        },
        t,
      ),
    ).toBe(
      'Ô D7 (cột Mã số thuế) là số hoặc ngày nên Excel có thể đã đổi giá trị, như bỏ số 0 ở đầu. Hãy định dạng cột này là Text rồi gõ lại',
    );
    expect(
      formatPartnerImportFileProblem({ file: null, problem: 'formulaCell', cell: 'B12' }, tEn),
    ).toBe(
      'Cell B12 holds a formula without a calculated value. Open the file in Excel and save it, or paste the values only (Paste Values)',
    );
  });

  it('names the error a cell shows, which pasting the values would keep', () => {
    expect(
      formatPartnerImportFileProblem(
        { file: null, problem: 'errorCell', cell: 'A5', error: '#N/A' },
        t,
      ),
    ).toBe('Ô A5 đang báo lỗi #N/A. Hãy sửa công thức hoặc giá trị ở ô này rồi tải tệp lên lại');
  });

  it('says of a file of another kind that it is one, by its name (2a, MSG-CHUNG-28)', () => {
    expect(
      formatPartnerImportFileProblem(
        { file: null, problem: 'wrongType', fileName: 'DanhBa.csv' },
        t,
      ),
    ).toBe('Tệp DanhBa.csv không đúng loại. Hãy chọn tệp Excel .xlsx');
  });

  it.each([
    ['unreadable', 'Tệp không hợp lệ hoặc có mã độc. Hãy chọn tệp khác'],
    ['invalidTemplate', 'Tệp không đúng mẫu. Hãy tải tệp mẫu và nhập lại'],
  ] as const)('tells apart the other two files not taken: %s (2a)', (problem, sentence) => {
    expect(formatPartnerImportFileProblem({ file: null, problem }, t)).toBe(sentence);
  });

  it('asks to choose again a file the browser no longer reads', () => {
    expect(formatPartnerImportFileProblem({ file: null, problem: 'fileChanged' }, t)).toBe(
      'Tệp đã thay đổi hoặc không còn ở chỗ cũ sau khi chọn. Hãy chọn lại tệp',
    );
  });
});

describe('the words the guide sheet tells the user to type', () => {
  it('are in the guide, and read back by the API as what they stand for, in both languages', () => {
    [t, tEn].forEach((translate) => {
      [EPartnerKind.Organization, EPartnerKind.Individual].forEach((kind) => {
        const word = translate(`kind.${kind}`);
        expect(translate('import.guide.column.kind')).toContain(word);
        expect(parsePartnerImportKind(word)).toBe(kind);
      });
      expect(translate('import.guide.column.isCustomer')).toMatch(/\bx\b/);
    });
    expect(parsePartnerImportFlag('x')).toBe(true);
    expect(parsePartnerImportFlag('X')).toBe(true);
    expect(parsePartnerImportFlag('')).toBe(false);
  });
});
