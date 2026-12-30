import {
  EPartnerImportAccountFault,
  EPartnerImportColumn,
  EPartnerImportRowReason,
  EPartnerKind,
  IPartnerImportRowReasonDetail,
  parseWaitingPartnerImportFlag,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_EMAIL_MAX_LENGTH,
  PARTNER_GROUPS_MAX,
  PARTNER_NAME_MAX_LENGTH,
  TPartnerImportCells,
} from '@finny/shared';
import { checkImportRow, IImportCatalogues, splitGroupCodes } from './partner-import-row.rules';

const catalogues: IImportCatalogues = {
  banks: new Map([['vietcombank', 'bank-vcb']]),
  groups: new Map([
    ['NCC-VT', { id: 'group-vt', isActive: true }],
    ['KH-LE', { id: 'group-le', isActive: true }],
    ['CU', { id: 'group-cu', isActive: false }],
  ]),
};

/** Row 1 of the example of UC 4.6: an organization in Vietnam, without a code. */
const row = (change: TPartnerImportCells = {}): TPartnerImportCells => ({
  [EPartnerImportColumn.Name]: 'Công ty CP In Hoa Sen',
  [EPartnerImportColumn.Kind]: 'Tổ chức',
  [EPartnerImportColumn.TaxCode]: '0108765432',
  [EPartnerImportColumn.IsCustomer]: 'Có',
  ...change,
});

const reasonOf = (cells: TPartnerImportCells): IPartnerImportRowReasonDetail | undefined =>
  checkImportRow(cells, catalogues).reason;

const fault = (
  code: EPartnerImportRowReason,
  column: EPartnerImportColumn | null,
  value: string | null = null,
): IPartnerImportRowReasonDetail => ({ code, column, value });

const { Required, InvalidValue, TooLong } = EPartnerImportRowReason;

describe('import row rules (UC 4.6 step 4a)', () => {
  it('reads a full row into the partner it would create', () => {
    const { entry } = checkImportRow(
      {
        [EPartnerImportColumn.Code]: ' ncc-0042 ',
        [EPartnerImportColumn.Name]: 'Nguyễn Văn An',
        [EPartnerImportColumn.ShortName]: 'Anh An',
        [EPartnerImportColumn.Kind]: 'cá nhân',
        [EPartnerImportColumn.IsForeign]: 'không',
        [EPartnerImportColumn.TaxCode]: '001085012345',
        [EPartnerImportColumn.IsCustomer]: 'Có',
        [EPartnerImportColumn.IsSupplier]: ' CÓ ',
        [EPartnerImportColumn.Email]: ' An.Nguyen@Example.com ',
        [EPartnerImportColumn.Phone]: '0912 345 678',
        [EPartnerImportColumn.ReceivableCreditDays]: '030',
        [EPartnerImportColumn.PayableCreditDays]: '0',
        [EPartnerImportColumn.IdentityNo]: '0010 8501 2345',
        [EPartnerImportColumn.GroupCodes]: 'NCC-VT, KH-LE, NCC-VT,',
        [EPartnerImportColumn.BankShortName]: 'VIETCOMBANK',
        [EPartnerImportColumn.BankAccountNo]: ' minhan6868 ',
        [EPartnerImportColumn.BankAccountHolder]: 'NGUYEN VAN AN',
      },
      catalogues,
    );

    expect(entry).toEqual({
      code: 'NCC-0042',
      name: 'Nguyễn Văn An',
      shortName: 'Anh An',
      kind: EPartnerKind.Individual,
      isForeign: false,
      taxCode: '001085012345',
      isCustomer: true,
      isSupplier: true,
      address: null,
      email: 'an.nguyen@example.com',
      phone: '0912 345 678',
      contactName: null,
      receivableCreditDays: 30,
      payableCreditDays: 0,
      identityNo: '001085012345',
      groupIds: ['group-vt', 'group-le'],
      note: null,
      bankAccount: {
        account: {
          bankId: 'bank-vcb',
          accountNo: 'MINHAN6868',
          accountHolder: 'NGUYEN VAN AN',
          branch: null,
        },
        note: null,
        accountNo: 'MINHAN6868',
      },
    });
  });

  it('leaves the code empty, for the partner to be given one', () => {
    expect(checkImportRow(row(), catalogues).entry?.code).toBeNull();
  });

  describe('a row with several faults', () => {
    const {
      Code,
      Name,
      ShortName,
      Kind,
      IsForeign,
      TaxCode,
      IsCustomer,
      IsSupplier,
      Address,
      Email,
      Phone,
      ContactName,
      ReceivableCreditDays,
      PayableCreditDays,
      IdentityNo,
      GroupCodes,
      Note,
    } = EPartnerImportColumn;
    const { RoleRequired, CodeTooLong, InvalidTaxCode, GroupNotFound } = EPartnerImportRowReason;
    const tooLong = 'A'.repeat(1001);

    it('is told what is missing, then its role, then its code, before any other value (5a to 5d)', () => {
      const cells: TPartnerImportCells = {
        [Code]: 'X'.repeat(PARTNER_CODE_MAX_LENGTH + 1),
        [Email]: 'ketoan@',
      };
      const corrections: [TPartnerImportCells, IPartnerImportRowReasonDetail][] = [
        [{}, fault(Required, Name)],
        [{ [Name]: 'Công ty CP In Hoa Sen' }, fault(Required, Kind)],
        [{ [Kind]: 'Tổ chức' }, fault(RoleRequired, null)],
        [{ [IsSupplier]: 'Có' }, fault(CodeTooLong, Code)],
        [{ [Code]: 'NCC-01' }, fault(InvalidValue, Email)],
      ];

      for (const [correction, reason] of corrections) {
        Object.assign(cells, correction);
        expect(reasonOf(cells)).toEqual(reason);
      }
    });

    it('is told the first of the values in the order of table 4.2', () => {
      const cells: TPartnerImportCells = {
        [Code]: 'NCC 01',
        [Name]: tooLong,
        [ShortName]: tooLong,
        [Kind]: 'Hộ kinh doanh',
        [IsForeign]: 'x',
        [TaxCode]: '123',
        [IsCustomer]: 'x',
        [IsSupplier]: 'x',
        [Address]: tooLong,
        [Email]: 'ketoan@',
        [Phone]: tooLong,
        [ContactName]: tooLong,
        [ReceivableCreditDays]: '-5',
        [PayableCreditDays]: '12.5',
        [IdentityNo]: 'giấy tờ?',
        [GroupCodes]: 'VT9',
        [Note]: tooLong,
      };
      const corrections: [IPartnerImportRowReasonDetail, string][] = [
        [fault(InvalidValue, Code), 'NCC-01'],
        [fault(TooLong, Name), 'Nguyễn Văn An'],
        [fault(TooLong, ShortName), 'Anh An'],
        [fault(InvalidValue, Kind), 'Cá nhân'],
        [fault(InvalidValue, IsForeign), 'Không'],
        [fault(InvalidTaxCode, TaxCode), '001085012345'],
        [fault(InvalidValue, IsCustomer), 'Có'],
        [fault(InvalidValue, IsSupplier), 'Không'],
        [fault(TooLong, Address), '12 Láng Hạ, Hà Nội'],
        [fault(InvalidValue, Email), 'an@example.com'],
        [fault(TooLong, Phone), '0912 345 678'],
        [fault(TooLong, ContactName), 'Chị Bình'],
        [fault(InvalidValue, ReceivableCreditDays), '5'],
        [fault(InvalidValue, PayableCreditDays), '12'],
        [fault(InvalidValue, IdentityNo), '001085012345'],
        [fault(GroupNotFound, GroupCodes, 'VT9'), 'KH-LE'],
        [fault(TooLong, Note), 'Chỉ nhận chuyển khoản'],
      ];

      for (const [reason, corrected] of corrections) {
        expect(reasonOf(cells)).toEqual(reason);
        if (reason.column) {
          cells[reason.column] = corrected;
        }
      }
      expect(reasonOf(cells)).toBeUndefined();
    });
  });

  it.each([
    [
      'an empty kind',
      { [EPartnerImportColumn.Kind]: '' },
      fault(Required, EPartnerImportColumn.Kind),
    ],
    [
      'a kind it does not know',
      { [EPartnerImportColumn.Kind]: 'Hộ kinh doanh' },
      fault(InvalidValue, EPartnerImportColumn.Kind),
    ],
    [
      'a yes/no cell with another word',
      { [EPartnerImportColumn.IsSupplier]: 'có thể' },
      fault(InvalidValue, EPartnerImportColumn.IsSupplier),
    ],
    [
      'an "x" for the only role, which is not a role left out',
      { [EPartnerImportColumn.IsCustomer]: 'x' },
      fault(InvalidValue, EPartnerImportColumn.IsCustomer),
    ],
    [
      'a code with a space inside',
      { [EPartnerImportColumn.Code]: 'NCC 01' },
      fault(InvalidValue, EPartnerImportColumn.Code),
    ],
    [
      'a name too long',
      { [EPartnerImportColumn.Name]: 'A'.repeat(PARTNER_NAME_MAX_LENGTH + 1) },
      fault(TooLong, EPartnerImportColumn.Name),
    ],
    [
      'an email that is not one',
      { [EPartnerImportColumn.Email]: 'ketoan@' },
      fault(InvalidValue, EPartnerImportColumn.Email),
    ],
    [
      'an email too long',
      { [EPartnerImportColumn.Email]: `${'k'.repeat(PARTNER_EMAIL_MAX_LENGTH)}@congty.vn` },
      fault(TooLong, EPartnerImportColumn.Email),
    ],
    [
      'credit days over 999',
      { [EPartnerImportColumn.ReceivableCreditDays]: '1000' },
      fault(InvalidValue, EPartnerImportColumn.ReceivableCreditDays),
    ],
    [
      'credit days that are not whole',
      { [EPartnerImportColumn.PayableCreditDays]: '12.5' },
      fault(InvalidValue, EPartnerImportColumn.PayableCreditDays),
    ],
  ])('turns away %s', (_case, change, reason) => {
    expect(reasonOf(row(change))).toEqual(reason);
  });

  it('takes an email as long as the form does (table 4.2, field 12)', () => {
    const email = `${'k'.repeat(PARTNER_EMAIL_MAX_LENGTH - '@congty.vn'.length)}@congty.vn`;

    expect(
      checkImportRow(row({ [EPartnerImportColumn.Email]: email }), catalogues).entry?.email,
    ).toBe(email);
  });

  it('wants the customer or supplier role, in no column', () => {
    expect(reasonOf(row({ [EPartnerImportColumn.IsCustomer]: 'không' }))).toEqual(
      fault(EPartnerImportRowReason.RoleRequired, null),
    );
    expect(reasonOf(row({ [EPartnerImportColumn.IsCustomer]: '' }))).toEqual(
      fault(EPartnerImportRowReason.RoleRequired, null),
    );
  });

  it('reads the "x" of a row that waits since an earlier release', () => {
    const cells = row({
      [EPartnerImportColumn.IsForeign]: '0',
      [EPartnerImportColumn.IsCustomer]: 'x',
      [EPartnerImportColumn.IsSupplier]: 'n',
    });

    expect(checkImportRow(cells, catalogues, parseWaitingPartnerImportFlag).entry).toMatchObject({
      isForeign: false,
      isCustomer: true,
      isSupplier: false,
    });
  });

  describe('the tax code (QT-04)', () => {
    it('may be missing, of an organization in Vietnam too (QT-04 a)', () => {
      expect(
        checkImportRow(row({ [EPartnerImportColumn.TaxCode]: ' ' }), catalogues).entry,
      ).toMatchObject({ kind: EPartnerKind.Organization, isForeign: false, taxCode: null });
    });

    it('is in the format of an organization in Vietnam once there is one', () => {
      for (const taxCode of ['123', '010876543', '001085012345']) {
        expect(reasonOf(row({ [EPartnerImportColumn.TaxCode]: taxCode }))).toEqual(
          fault(EPartnerImportRowReason.InvalidTaxCode, EPartnerImportColumn.TaxCode),
        );
      }
      expect(reasonOf(row({ [EPartnerImportColumn.TaxCode]: '0108765432-001' }))).toBeUndefined();
    });

    it('takes any text of a foreign partner, or none', () => {
      const foreign = { [EPartnerImportColumn.IsForeign]: 'Có' };

      expect(
        reasonOf(row({ ...foreign, [EPartnerImportColumn.TaxCode]: 'DE-811-907-980' })),
      ).toBeUndefined();
      expect(reasonOf(row({ ...foreign, [EPartnerImportColumn.TaxCode]: '' }))).toBeUndefined();
    });
  });

  it('keeps the ID number of an individual only', () => {
    const identityNo = { [EPartnerImportColumn.IdentityNo]: 'giấy tờ?' };

    expect(checkImportRow(row(identityNo), catalogues).entry?.identityNo).toBeNull();
    expect(
      reasonOf(
        row({
          ...identityNo,
          [EPartnerImportColumn.Kind]: 'Cá nhân',
          [EPartnerImportColumn.TaxCode]: '',
        }),
      ),
    ).toEqual(fault(InvalidValue, EPartnerImportColumn.IdentityNo));
  });

  describe('the groups (QT-35 d, e)', () => {
    it('splits the codes at commas, each once, empty pieces left out', () => {
      expect(splitGroupCodes(' NCC-VT ,, KH-LE , ncc-vt ')).toEqual(['NCC-VT', 'KH-LE']);
      expect(splitGroupCodes(undefined)).toEqual([]);
    });

    it('names the group it cannot take, whatever the case of the code (Q13)', () => {
      expect(reasonOf(row({ [EPartnerImportColumn.GroupCodes]: 'ncc-vt' }))).toBeUndefined();
      expect(reasonOf(row({ [EPartnerImportColumn.GroupCodes]: 'NCC-VT, vt9' }))).toEqual(
        fault(EPartnerImportRowReason.GroupNotFound, EPartnerImportColumn.GroupCodes, 'VT9'),
      );
      expect(reasonOf(row({ [EPartnerImportColumn.GroupCodes]: 'CU' }))).toEqual(
        fault(EPartnerImportRowReason.GroupInactive, EPartnerImportColumn.GroupCodes, 'CU'),
      );
    });

    it(`takes at most ${PARTNER_GROUPS_MAX} codes`, () => {
      const codes = Array.from({ length: PARTNER_GROUPS_MAX + 1 }, (_, index) => `G${index}`);

      expect(reasonOf(row({ [EPartnerImportColumn.GroupCodes]: codes.join(',') }))).toEqual(
        fault(EPartnerImportRowReason.TooManyGroups, EPartnerImportColumn.GroupCodes),
      );
    });
  });

  describe('the bank account (QT-28 c, d)', () => {
    const { BankShortName, BankAccountNo, BankAccountHolder, BankBranch } = EPartnerImportColumn;
    const { BankNotFound, InvalidAccountNo, Missing, TooLong } = EPartnerImportAccountFault;
    const account = {
      [BankShortName]: 'Vietcombank',
      [BankAccountNo]: '0011004567890',
      [BankAccountHolder]: 'CONG TY CP IN HOA SEN',
    };
    const readAccount = (change: TPartnerImportCells) => {
      const { entry, reason } = checkImportRow(row({ ...account, ...change }), catalogues);
      expect(reason).toBeUndefined();
      return entry?.bankAccount;
    };

    it('is none, without a note, when its four columns are empty', () => {
      expect(checkImportRow(row(), catalogues).entry?.bankAccount).toEqual({
        account: null,
        note: null,
        accountNo: null,
      });
    });

    it('finds the bank by its short name in any case', () => {
      expect(readAccount({ [BankShortName]: ' VIETCOMBANK ', [BankBranch]: 'Hà Nội' })).toEqual({
        account: {
          bankId: 'bank-vcb',
          accountNo: '0011004567890',
          accountHolder: 'CONG TY CP IN HOA SEN',
          branch: 'Hà Nội',
        },
        note: null,
        accountNo: '0011004567890',
      });
    });

    it.each([
      [
        'a bank the catalogue does not have',
        { [BankShortName]: 'ABCBANK' },
        BankNotFound,
        BankShortName,
      ],
      ['a number with a dash', { [BankAccountNo]: '0011-0045' }, InvalidAccountNo, BankAccountNo],
      [
        'a number of 35 characters',
        { [BankAccountNo]: '1'.repeat(35) },
        InvalidAccountNo,
        BankAccountNo,
      ],
      ['no bank', { [BankShortName]: '  ' }, Missing, BankShortName],
      ['no number', { [BankAccountNo]: '' }, Missing, BankAccountNo],
      ['no holder', { [BankAccountHolder]: '' }, Missing, BankAccountHolder],
      ['a holder too long', { [BankAccountHolder]: 'A'.repeat(256) }, TooLong, BankAccountHolder],
      ['a branch too long', { [BankBranch]: 'A'.repeat(256) }, TooLong, BankBranch],
    ])(
      'leaves the account out for %s, and keeps the partner',
      (_case, change, faultCode, column) => {
        expect(readAccount(change)).toMatchObject({
          account: null,
          note: { fault: faultCode, column },
        });
      },
    );

    it('says the first thing wrong: the bank, the number, then the first cell left empty', () => {
      const wrongTwice = { [BankShortName]: 'ABCBANK', [BankAccountNo]: '12 345' };

      expect(readAccount(wrongTwice)?.note).toEqual({ fault: BankNotFound, column: BankShortName });
      expect(
        readAccount({ [BankShortName]: '', [BankAccountNo]: '12 345', [BankAccountHolder]: '' })
          ?.note,
      ).toEqual({ fault: InvalidAccountNo, column: BankAccountNo });
      expect(
        readAccount({
          [BankShortName]: '',
          [BankAccountNo]: '',
          [BankAccountHolder]: '',
          [BankBranch]: 'Hà Nội',
        })?.note,
      ).toEqual({ fault: Missing, column: BankShortName });
      expect(
        readAccount({ [BankAccountNo]: '', [BankAccountHolder]: 'A'.repeat(256) })?.note,
      ).toEqual({ fault: Missing, column: BankAccountNo });
    });

    it('keeps a number in the form of one for the duplicates, though its account is left out (QT-21 b)', () => {
      expect(readAccount({ [BankShortName]: 'ABCBANK' })?.accountNo).toBe('0011004567890');
      expect(readAccount({ [BankAccountHolder]: '' })?.accountNo).toBe('0011004567890');
      expect(readAccount({ [BankAccountNo]: '0011-0045' })?.accountNo).toBeNull();
    });
  });
});
