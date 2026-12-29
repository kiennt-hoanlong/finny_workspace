import {
  EPartnerImportColumn,
  EPartnerImportRowReason,
  EPartnerKind,
  IPartnerImportRowReasonDetail,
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
  [EPartnerImportColumn.IsCustomer]: 'x',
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
        [EPartnerImportColumn.IsSupplier]: 'x',
        [EPartnerImportColumn.Email]: ' An.Nguyen@Example.com ',
        [EPartnerImportColumn.Phone]: '0912 345 678',
        [EPartnerImportColumn.ReceivableCreditDays]: '30',
        [EPartnerImportColumn.PayableCreditDays]: '0',
        [EPartnerImportColumn.IdentityNo]: '0010 8501 2345',
        [EPartnerImportColumn.GroupCodes]: 'NCC-VT, KH-LE, NCC-VT,',
        [EPartnerImportColumn.BankShortName]: 'VIETCOMBANK',
        [EPartnerImportColumn.BankAccountNo]: '0011 0045 67890',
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
        bankId: 'bank-vcb',
        accountNo: '0011004567890',
        accountHolder: 'NGUYEN VAN AN',
        branch: null,
      },
    });
  });

  it('leaves the code empty, for the partner to be given one', () => {
    expect(checkImportRow(row(), catalogues).entry?.code).toBeNull();
  });

  it('gives the first fault in the order of the columns', () => {
    expect(
      reasonOf(
        row({ [EPartnerImportColumn.Code]: 'X'.repeat(31), [EPartnerImportColumn.Name]: '' }),
      ),
    ).toEqual(fault(EPartnerImportRowReason.CodeTooLong, EPartnerImportColumn.Code));
    expect(reasonOf(row({ [EPartnerImportColumn.Name]: '   ' }))).toEqual(
      fault(Required, EPartnerImportColumn.Name),
    );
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
      const foreign = { [EPartnerImportColumn.IsForeign]: 'x' };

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

  describe('the bank account (QT-28 c)', () => {
    const account = {
      [EPartnerImportColumn.BankShortName]: 'Vietcombank',
      [EPartnerImportColumn.BankAccountNo]: '0011004567890',
      [EPartnerImportColumn.BankAccountHolder]: 'CONG TY CP IN HOA SEN',
    };

    it('is none when its four columns are empty', () => {
      expect(checkImportRow(row(), catalogues).entry?.bankAccount).toBeNull();
    });

    it('wants the bank, the number and the holder together', () => {
      expect(reasonOf(row({ ...account, [EPartnerImportColumn.BankShortName]: '' }))).toEqual(
        fault(Required, EPartnerImportColumn.BankShortName),
      );
      expect(reasonOf(row({ [EPartnerImportColumn.BankBranch]: 'Hà Nội' }))).toEqual(
        fault(Required, EPartnerImportColumn.BankShortName),
      );
      expect(reasonOf(row({ ...account, [EPartnerImportColumn.BankAccountHolder]: '' }))).toEqual(
        fault(Required, EPartnerImportColumn.BankAccountHolder),
      );
    });

    it('finds the bank by its short name in any case, and checks the number', () => {
      expect(reasonOf(row({ ...account, [EPartnerImportColumn.BankShortName]: 'ACB' }))).toEqual(
        fault(EPartnerImportRowReason.BankNotFound, EPartnerImportColumn.BankShortName),
      );
      expect(reasonOf(row({ ...account, [EPartnerImportColumn.BankAccountNo]: '12-345' }))).toEqual(
        fault(EPartnerImportRowReason.InvalidBankAccountNo, EPartnerImportColumn.BankAccountNo),
      );
    });
  });
});
