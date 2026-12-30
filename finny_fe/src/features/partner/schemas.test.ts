import {
  EPartnerKind,
  EPartnerSource,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_CONTACT_NAME_MAX_LENGTH,
  PARTNER_GROUPS_MAX,
  PARTNER_IDENTITY_NO_MAX_LENGTH,
  PARTNER_NOTE_MAX_LENGTH,
  PARTNER_SHORT_NAME_MAX_LENGTH,
  PARTNER_TAX_CODE_MAX_LENGTH,
  PARTNER_UPDATE_REASON_MAX_LENGTH,
} from '@finny/shared';

import {
  composePartnerBankAccountFormSchema,
  createPartnerMergeSuggestSchema,
  editPartnerFormSchema,
  partnerCompanySettingFormSchema,
  partnerCompanySettingSchema,
  partnerFormSchema,
} from './schemas';

import type { TPartnerBankAccountFormValues, TPartnerFormValues } from './schemas';

const VALUES: TPartnerFormValues = {
  code: 'NCC0001',
  name: 'Công ty TNHH Giấy An Phát',
  shortName: '',
  kind: EPartnerKind.Organization,
  isCustomer: false,
  isSupplier: true,
  isForeign: false,
  taxCode: '0101234567',
  identityNo: '',
  isInternal: false,
  internalCompanyId: '',
  savedInternalCompany: null,
  address: '',
  phone: '',
  email: '',
  contactName: '',
  receivableCreditDays: '',
  payableCreditDays: '',
  groups: [],
  note: '',
  reason: '',
};

/** The partner of `VALUES` as an edit form is filled from it. */
const SAVED = {
  name: VALUES.name,
  source: EPartnerSource.Manual,
  kind: EPartnerKind.Organization,
  isForeign: false,
  taxCode: '0101234567',
  identityNo: null,
};

/** A person being edited: the tax code and the ID number came masked (QT-34 a). */
const MASKED_INDIVIDUAL: TPartnerFormValues = {
  ...VALUES,
  kind: EPartnerKind.Individual,
  taxCode: '******5678',
  identityNo: '********2345',
};

const SAVED_INDIVIDUAL = {
  name: VALUES.name,
  source: EPartnerSource.Manual,
  kind: EPartnerKind.Individual,
  isForeign: false,
  taxCode: '******5678',
  identityNo: '********2345',
};

/** The form of "edit" for that person. */
const editSchema = editPartnerFormSchema(SAVED_INDIVIDUAL, false);

const MASKED_NUMBER = 'partner:form.error.maskedNumber';
const TAX_CODE_FORMAT = 'partner:form.error.taxCodeFormat';

/** The first message of each field, as the form shows them. */
const getMessages = (
  values: TPartnerFormValues,
  schema: typeof partnerFormSchema = partnerFormSchema,
): Record<string, string> => {
  const result = schema.safeParse(values);
  const issues = result.success ? [] : result.error.issues;
  return Object.fromEntries(
    issues.toReversed().map((issue) => [issue.path.join('.'), issue.message]),
  );
};

describe('partnerFormSchema', () => {
  it('produces the body of a create request: codes in stored form, an empty box as null', () => {
    const input = partnerFormSchema.parse({
      ...VALUES,
      code: ' ncc0001 ',
      name: '  Công ty TNHH Giấy An Phát ',
      shortName: ' Giấy An Phát ',
      taxCode: ' 0101234567-001 ',
      address: '  12 Láng Hạ ',
      email: ' ketoan@anphat.vn ',
      payableCreditDays: ' 30 ',
      groups: [
        { id: 'pg-dv', code: 'DV', name: 'Dịch vụ' },
        { id: 'pg-vt', code: 'VT', name: 'Vật tư xây dựng' },
      ],
      note: ' Chỉ nhận chuyển khoản ',
    });

    // Strict: a key the backend does not know, as the fields only the form uses, gives a 400.
    expect(input).toStrictEqual({
      code: 'NCC0001',
      name: 'Công ty TNHH Giấy An Phát',
      shortName: 'Giấy An Phát',
      kind: EPartnerKind.Organization,
      isCustomer: false,
      isSupplier: true,
      isForeign: false,
      taxCode: '0101234567-001',
      identityNo: null,
      internalCompanyId: null,
      address: '12 Láng Hạ',
      phone: null,
      email: 'ketoan@anphat.vn',
      contactName: null,
      receivableCreditDays: null,
      payableCreditDays: 30,
      groupIds: ['pg-dv', 'pg-vt'],
      note: 'Chỉ nhận chuyển khoản',
    });
  });

  it('takes each credit term from 0 to 999 days', () => {
    expect(
      partnerFormSchema.parse({ ...VALUES, receivableCreditDays: '0', payableCreditDays: '999' }),
    ).toMatchObject({ receivableCreditDays: 0, payableCreditDays: 999 });
  });

  it.each([
    ...['1.5', '7.5', '1,5', '1 000', '30 days'].map((days) => [days, 'notWhole', 'notWhole']),
    ...['-1', '-1,5', '-'].map((days) => [days, 'receivableNegative', 'payableNegative']),
    // More digits than a number holds are no missing term either.
    ...['1000', '9'.repeat(400)].map((days) => [days, 'receivableTooMany', 'payableTooMany']),
  ])(
    'refuses %j as credit days in either box, rather than reading it (UC 4.2 5d)',
    (days, ...keys) => {
      const [receivable, payable] = keys.map((key) => `partner:creditDays.error.${key}`);
      expect(
        getMessages({ ...VALUES, receivableCreditDays: days, payableCreditDays: days }),
      ).toEqual({
        receivableCreditDays: receivable,
        payableCreditDays: payable,
      });
    },
  );

  it('keeps the short name and the contact person within their limits', () => {
    expect(
      getMessages({
        ...VALUES,
        shortName: 'x'.repeat(PARTNER_SHORT_NAME_MAX_LENGTH + 1),
        contactName: 'x'.repeat(PARTNER_CONTACT_NAME_MAX_LENGTH + 1),
      }),
    ).toEqual({
      shortName: 'partner:form.error.tooLong',
      contactName: 'partner:form.error.tooLong',
    });
  });

  it('takes up to 20 groups and a note of 1,000 characters (table 4.2, fields 18 and 19)', () => {
    const groupsOf = (count: number) =>
      Array.from({ length: count }, (_, index) => ({
        id: `pg-${index}`,
        code: `N${index}`,
        name: `Nhóm ${index}`,
      }));
    const full = {
      ...VALUES,
      groups: groupsOf(PARTNER_GROUPS_MAX),
      note: 'x'.repeat(PARTNER_NOTE_MAX_LENGTH),
    };

    expect(partnerFormSchema.parse(full).groupIds).toHaveLength(PARTNER_GROUPS_MAX);
    expect(
      getMessages({ ...full, groups: groupsOf(PARTNER_GROUPS_MAX + 1), note: `${full.note}x` }),
    ).toEqual({
      groups: 'partner:form.error.tooManyGroups',
      note: 'partner:form.error.tooLong',
    });
  });

  it('leaves an empty code to the backend, which gives the next DT code (QT-02), and asks for the name', () => {
    expect(getMessages({ ...VALUES, code: '  ', name: ' ' })).toEqual({
      name: 'partner:form.error.nameRequired',
    });
    expect(partnerFormSchema.parse({ ...VALUES, code: '  ' }).code).toBeNull();
  });

  it('takes a code of up to 30 characters, and says when it is longer (5c)', () => {
    expect(
      partnerFormSchema.parse({ ...VALUES, code: 'm'.repeat(PARTNER_CODE_MAX_LENGTH) }).code,
    ).toBe('M'.repeat(PARTNER_CODE_MAX_LENGTH));
    expect(getMessages({ ...VALUES, code: 'M'.repeat(PARTNER_CODE_MAX_LENGTH + 1) })).toEqual({
      code: 'partner:form.error.codeTooLong',
    });
  });

  it('rejects a code with a character the backend would refuse', () => {
    expect(getMessages({ ...VALUES, code: 'NCC 0001' })).toEqual({
      code: 'partner:form.error.codeFormat',
    });
  });

  it('asks for at least one role, at the first role box', () => {
    expect(getMessages({ ...VALUES, isCustomer: false, isSupplier: false })).toEqual({
      isCustomer: 'partner:form.error.roleRequired',
    });
  });

  it('asks an organization in Vietnam for its tax code, not an individual or a foreign partner', () => {
    expect(getMessages({ ...VALUES, taxCode: ' ' })).toEqual({
      taxCode: 'partner:form.error.taxCodeRequired',
    });
    expect(
      partnerFormSchema.parse({ ...VALUES, kind: EPartnerKind.Individual, taxCode: '' }).taxCode,
    ).toBeNull();
    expect(partnerFormSchema.parse({ ...VALUES, isForeign: true, taxCode: '' }).taxCode).toBeNull();
  });

  it('lets an edit leave a tax code missing as it came, and take none out (QT-04 a)', () => {
    const lackingOne = editPartnerFormSchema({ ...SAVED, taxCode: null }, false);
    const holdingOne = editPartnerFormSchema(SAVED, false);

    expect(lackingOne.parse({ ...VALUES, taxCode: ' ' }).taxCode).toBeNull();
    expect(getMessages({ ...VALUES, taxCode: '123' }, lackingOne)).toEqual({
      taxCode: TAX_CODE_FORMAT,
    });
    expect(getMessages({ ...VALUES, taxCode: ' ' }, holdingOne)).toEqual({
      taxCode: 'partner:form.error.taxCodeRequired',
    });
  });

  it.each([
    { kind: EPartnerKind.Organization, taxCode: '0101234567', message: undefined },
    { kind: EPartnerKind.Organization, taxCode: '0101234567-001', message: undefined },
    { kind: EPartnerKind.Organization, taxCode: '010123456', message: TAX_CODE_FORMAT },
    { kind: EPartnerKind.Organization, taxCode: '0101234567-01', message: TAX_CODE_FORMAT },
    { kind: EPartnerKind.Organization, taxCode: '001090012345', message: TAX_CODE_FORMAT },
    { kind: EPartnerKind.Individual, taxCode: '8012345678', message: undefined },
    { kind: EPartnerKind.Individual, taxCode: '001090012345', message: undefined },
    { kind: EPartnerKind.Individual, taxCode: '0101234567-001', message: TAX_CODE_FORMAT },
  ])('checks $taxCode of an $kind in Vietnam against QT-04 (5d)', ({ kind, taxCode, message }) => {
    expect(getMessages({ ...VALUES, kind, taxCode }).taxCode).toBe(message);
  });

  it('takes a foreign tax code of up to 20 characters (UC 4.2, acceptance row 11)', () => {
    const foreign = { ...VALUES, isForeign: true };
    const longest = 'G'.repeat(PARTNER_TAX_CODE_MAX_LENGTH);

    expect(partnerFormSchema.parse({ ...foreign, taxCode: longest }).taxCode).toBe(longest);
    expect(Object.keys(getMessages({ ...foreign, taxCode: `${longest}G` }))).toEqual(['taxCode']);
  });

  it('takes the tax code of a foreign partner as it is written there, in stored form', () => {
    expect(
      partnerFormSchema.parse({ ...VALUES, isForeign: true, taxCode: ' gb 123/456 ' }),
    ).toMatchObject({ isForeign: true, taxCode: 'GB 123/456' });
  });

  it('names what is wrong with a tax code or an email, not that it is missing', () => {
    expect(getMessages({ ...VALUES, taxCode: '0101 234', email: 'ketoan@' })).toEqual({
      taxCode: TAX_CODE_FORMAT,
      email: 'common:validation.email',
    });
  });

  it('takes an email of 255 characters, and no longer one (table 4.2, field 12)', () => {
    const emailOf = (length: number): string =>
      `${'k'.repeat(length - '@congty.vn'.length)}@congty.vn`;

    expect(partnerFormSchema.parse({ ...VALUES, email: emailOf(255) }).email).toHaveLength(255);
    expect(getMessages({ ...VALUES, email: emailOf(256) })).toEqual({
      email: 'partner:form.error.tooLong',
    });
  });

  it('keeps the ID number of an individual in stored form, and none of an organization', () => {
    const individual = { ...VALUES, kind: EPartnerKind.Individual };
    expect(
      partnerFormSchema.parse({ ...individual, identityNo: ' 001 090 012345 ' }),
    ).toMatchObject({ identityNo: '001090012345' });
    expect(partnerFormSchema.parse({ ...individual, identityNo: 'b1234567' })).toMatchObject({
      identityNo: 'B1234567',
    });
    expect(partnerFormSchema.parse({ ...individual, identityNo: '' })).toMatchObject({
      identityNo: null,
    });
    // The box of an organization is hidden: what it still holds blocks nothing and is not kept.
    expect(partnerFormSchema.parse({ ...VALUES, identityNo: 'Số 12/AB' })).toMatchObject({
      identityNo: null,
    });
  });

  it('refuses an ID number too long, or with more than unaccented letters and digits', () => {
    const individual = { ...VALUES, kind: EPartnerKind.Individual };
    expect(
      getMessages({ ...individual, identityNo: '1'.repeat(PARTNER_IDENTITY_NO_MAX_LENGTH + 1) }),
    ).toEqual({ identityNo: 'partner:form.error.tooLong' });
    expect(getMessages({ ...individual, identityNo: 'B-1234567' })).toEqual({
      identityNo: 'partner:form.error.identityNoFormat',
    });
    expect(getMessages({ ...individual, identityNo: 'Số1234' })).toEqual({
      identityNo: 'partner:form.error.identityNoFormat',
    });
  });

  it('takes the numbers of a person left masked on "edit", for the update to leave out (QT-34 a)', () => {
    expect(editSchema.parse(MASKED_INDIVIDUAL)).toMatchObject({
      taxCode: '******5678',
      identityNo: '********2345',
    });
    // Made an organization, the masked tax code still stands for the one the backend holds; the
    // ID number of an organization is not kept.
    expect(
      editSchema.parse({ ...MASKED_INDIVIDUAL, kind: EPartnerKind.Organization }),
    ).toMatchObject({ taxCode: '******5678', identityNo: null });
    // On "add" nothing came masked: the stars are refused.
    expect(getMessages(MASKED_INDIVIDUAL)).toEqual({
      taxCode: MASKED_NUMBER,
      identityNo: MASKED_NUMBER,
    });
  });

  it('refuses a number typed over its mask that still holds a *, rather than saving the stars', () => {
    expect(
      getMessages(
        { ...MASKED_INDIVIDUAL, taxCode: '******5679', identityNo: '*******2345' },
        editSchema,
      ),
    ).toEqual({ taxCode: MASKED_NUMBER, identityNo: MASKED_NUMBER });
    // Abroad any text is a tax code, but not a mask pasted in.
    expect(getMessages({ ...VALUES, isForeign: true, taxCode: '******5678' })).toEqual({
      taxCode: MASKED_NUMBER,
    });
  });

  it('sends a number typed in full over its mask, and null for one cleared', () => {
    expect(
      editSchema.parse({ ...MASKED_INDIVIDUAL, taxCode: '8012345679', identityNo: '' }),
    ).toMatchObject({ taxCode: '8012345679', identityNo: null });
    expect(getMessages({ ...MASKED_INDIVIDUAL, taxCode: '801234567' }, editSchema)).toEqual({
      taxCode: TAX_CODE_FORMAT,
    });
  });

  it('asks for the company while "Công ty trong nhóm" is ticked, and sends none otherwise', () => {
    expect(getMessages({ ...VALUES, isInternal: true })).toEqual({
      internalCompanyId: 'partner:form.error.internalCompanyRequired',
    });
    expect(
      partnerFormSchema.parse({ ...VALUES, isInternal: true, internalCompanyId: 'co-mindra' }),
    ).toMatchObject({ internalCompanyId: 'co-mindra' });
    // Unticked, a company picked before is cleared.
    expect(
      partnerFormSchema.parse({ ...VALUES, isInternal: false, internalCompanyId: 'co-mindra' }),
    ).toMatchObject({ internalCompanyId: null });
  });

  it('reports every field in one go, the cross-field rules included', () => {
    expect(
      getMessages({
        ...VALUES,
        name: '',
        isSupplier: false,
        taxCode: '',
        isInternal: true,
        payableCreditDays: '7.5',
      }),
    ).toEqual({
      name: 'partner:form.error.nameRequired',
      isCustomer: 'partner:form.error.roleRequired',
      taxCode: 'partner:form.error.taxCodeRequired',
      internalCompanyId: 'partner:form.error.internalCompanyRequired',
      payableCreditDays: 'partner:creditDays.error.notWhole',
    });
  });
});

describe('createPartnerMergeSuggestSchema', () => {
  const schema = createPartnerMergeSuggestSchema('pt-131');

  /** The messages of a pick, as the dialog shows them. */
  const getPickMessages = (secondPartnerId: string): string[] => {
    const result = schema.safeParse({ secondPartnerId });
    return result.success ? [] : result.error.issues.map((issue) => issue.message);
  };

  it('pairs the partner of the page with the one picked: the body of a create request', () => {
    expect(schema.parse({ secondPartnerId: 'pt-125' })).toEqual({
      firstPartnerId: 'pt-131',
      secondPartnerId: 'pt-125',
    });
  });

  it('asks for a partner, and refuses the partner of the page itself (1a)', () => {
    expect(getPickMessages('')).toEqual(['partner:merge.suggest.partnerRequired']);
    expect(getPickMessages('pt-131')).toEqual(['partner:merge.suggest.samePartner']);
  });
});

describe('composePartnerBankAccountFormSchema', () => {
  const FOREIGN_BANK_ID = 'bk-foreign';
  const schema = composePartnerBankAccountFormSchema(FOREIGN_BANK_ID);
  const EMPTY_ACCOUNT: TPartnerBankAccountFormValues = {
    bankId: '',
    foreignBankName: '',
    swiftCode: '',
    accountNo: '',
    accountHolder: '',
    branch: '',
    isDefault: false,
  };
  const ACCOUNT: TPartnerBankAccountFormValues = {
    ...EMPTY_ACCOUNT,
    bankId: 'bk-1',
    accountNo: '0011004567890',
    accountHolder: 'CONG TY TNHH GIAY AN PHAT',
  };

  /** The first message of each field, as the dialog "Thêm tài khoản" shows them. */
  const getAccountMessages = (values: TPartnerBankAccountFormValues): Record<string, string> => {
    const result = schema.safeParse(values);
    const issues = result.success ? [] : result.error.issues;
    return Object.fromEntries(
      issues.toReversed().map((issue) => [issue.path.join('.'), issue.message]),
    );
  };

  it('names each required field left empty (UC 4.5, 3b)', () => {
    expect(getAccountMessages(EMPTY_ACCOUNT)).toEqual({
      bankId: 'partner:bank.error.bankRequired',
      accountNo: 'partner:bank.error.accountNoRequired',
      accountHolder: 'partner:bank.error.accountHolderRequired',
    });
  });

  it.each(['0011-004567', '0011 0045 67890', 'MINHÀN6868', '1'.repeat(35)])(
    'refuses %j as an account number (UC 4.5, 3c)',
    (accountNo) => {
      expect(getAccountMessages({ ...ACCOUNT, accountNo })).toEqual({
        accountNo: 'partner:bank.error.accountNoFormat',
      });
    },
  );

  it.each([
    [' minhan6868 ', 'MINHAN6868'],
    ['DE89370400440532013000', 'DE89370400440532013000'],
    ['1'.repeat(34), '1'.repeat(34)],
  ])('sends %j as %s, as the backend stores it (QT-27.1 b)', (accountNo, stored) => {
    expect(schema.parse({ ...ACCOUNT, accountNo })).toMatchObject({
      accountNo: stored,
    });
  });

  describe('at "Ngân hàng nước ngoài" (QT-27.1 d)', () => {
    const ABROAD: TPartnerBankAccountFormValues = {
      ...ACCOUNT,
      bankId: FOREIGN_BANK_ID,
      foreignBankName: ' Deutsche Bank ',
      swiftCode: 'deut deff',
      accountNo: 'DE89370400440532013000',
    };

    it('sends the bank typed in, its SWIFT code as the backend stores it', () => {
      const input = schema.parse(ABROAD);

      expect(input.foreignBank).toEqual({ name: 'Deutsche Bank', swiftCode: 'DEUTDEFF' });
      expect(input).not.toHaveProperty('foreignBankName');
      expect(input).not.toHaveProperty('swiftCode');
    });

    it('names each of the two left empty (UC 4.5, 3e)', () => {
      expect(getAccountMessages({ ...ABROAD, foreignBankName: ' ', swiftCode: ' ' })).toEqual({
        foreignBankName: 'partner:bank.error.foreignBankNameRequired',
        swiftCode: 'partner:bank.error.swiftCodeRequired',
      });
    });

    it.each(['DEUTDE', 'DEUTDEFF5', 'DEUTDEFF5000', 'DEUT-DEFF', 'ĐEUTDEFF'])(
      'refuses %j as a SWIFT code (UC 4.5, 3f)',
      (swiftCode) => {
        expect(getAccountMessages({ ...ABROAD, swiftCode })).toEqual({
          swiftCode: 'partner:bank.error.swiftCodeFormat',
        });
      },
    );

    it('neither checks nor sends the two once another bank is picked', () => {
      const values = { ...ABROAD, bankId: 'bk-1', foreignBankName: '', swiftCode: 'DEUT' };

      expect(schema.parse(values)).not.toHaveProperty('foreignBank');
    });
  });
});

describe('partnerCompanySettingFormSchema', () => {
  const empty = {
    receivableAccountCode: '',
    payableAccountCode: '',
    creditLimit: '',
    receivableCreditDays: '',
    payableCreditDays: '',
  };
  const errorsOf = (values: typeof empty) =>
    partnerCompanySettingFormSchema
      .safeParse(values)
      .error?.issues.map(({ path, message }) => [path.join('.'), message]);

  it('gives the body of UC 4.7: an empty box as null, the days as numbers', () => {
    expect(
      partnerCompanySettingFormSchema.parse({
        ...empty,
        receivableAccountCode: ' 1311 ',
        creditLimit: '500000000',
        receivableCreditDays: '45',
      }),
    ).toEqual({
      receivableAccountCode: '1311',
      payableAccountCode: null,
      creditLimit: '500000000',
      receivableCreditDays: 45,
      payableCreditDays: null,
    });
  });

  it('names the accounts of 3a and 3b, and a negative number of 3c', () => {
    expect(
      errorsOf({
        ...empty,
        receivableAccountCode: '331',
        payableAccountCode: '1311',
        creditLimit: '-1',
        payableCreditDays: '-5',
      }),
    ).toEqual([
      ['receivableAccountCode', 'partner:companySetting.error.receivableAccount'],
      ['payableAccountCode', 'partner:companySetting.error.payableAccount'],
      ['creditLimit', 'partner:companySetting.error.limitNegative'],
      ['payableCreditDays', 'partner:creditDays.error.payableNegative'],
    ]);
  });

  it('takes a limit in whole dong of 15 digits at most (3e)', () => {
    const limit = '9'.repeat(15);
    expect(partnerCompanySettingFormSchema.parse({ ...empty, creditLimit: limit })).toMatchObject({
      creditLimit: limit,
    });
    ['1234.5', '9'.repeat(16)].forEach((creditLimit) => {
      expect(errorsOf({ ...empty, creditLimit })).toEqual([
        ['creditLimit', 'partner:companySetting.error.limitFormat'],
      ]);
    });
  });

  it('names what is wrong with days that are not negative but wrong', () => {
    expect(errorsOf({ ...empty, receivableCreditDays: '1000', payableCreditDays: '1,5' })).toEqual([
      ['receivableCreditDays', 'partner:creditDays.error.receivableTooMany'],
      ['payableCreditDays', 'partner:creditDays.error.notWhole'],
    ]);
  });
});

describe('partnerCompanySettingSchema', () => {
  /** A row as the backend of the release before answers it: with no `updatedAt`. */
  const rowWithoutVersion = {
    company: { id: 'co-hl', code: 'HL', name: 'Hoàn Long' },
    saved: null,
    applied: {
      receivableAccountCode: '131',
      payableAccountCode: '331',
      creditLimit: null,
      receivableCreditDays: null,
      payableCreditDays: 30,
    },
    canUpdate: true,
  };

  it('keeps when the company last saved the row: the version a save sends back', () => {
    expect(
      partnerCompanySettingSchema.parse({
        ...rowWithoutVersion,
        updatedAt: '2027-01-15T02:00:00.000Z',
      }).updatedAt,
    ).toBe('2027-01-15T02:00:00.000Z');
  });

  it('reads a row with no version, from the backend before, as one never saved', () => {
    expect(partnerCompanySettingSchema.parse(rowWithoutVersion).updatedAt).toBeNull();
  });
});

describe('editPartnerFormSchema', () => {
  const person: TPartnerFormValues = {
    ...VALUES,
    kind: EPartnerKind.Individual,
    taxCode: '******4567',
  };
  const schema = editPartnerFormSchema(
    { ...SAVED_INDIVIDUAL, taxCode: '******4567', identityNo: null },
    false,
  );

  it("takes an individual's masked tax code left as it came (QT-34 a)", () => {
    expect(schema.parse(person).taxCode).toBe('******4567');
  });

  it('refuses a masked tax code once changed, and the masked text in a new partner', () => {
    expect(schema.safeParse({ ...person, taxCode: '*****4567' }).success).toBe(false);
    expect(partnerFormSchema.safeParse(person).success).toBe(false);
  });

  it('checks no tax code of "Khách lẻ" (QT-04 d)', () => {
    const walkIn = editPartnerFormSchema(
      { ...SAVED, taxCode: null, source: EPartnerSource.Seeded },
      false,
    );

    expect(walkIn.parse({ ...VALUES, taxCode: '' }).taxCode).toBeNull();
    expect(walkIn.parse({ ...VALUES, taxCode: '123' }).taxCode).toBe('123');
  });

  describe('"Lý do" of a partner in the books (UC 4.2 S3a, S3b; QT-26 a, b)', () => {
    const inBooks = editPartnerFormSchema(SAVED, true);

    it.each<[string, Partial<TPartnerFormValues>]>([
      ['the name', { name: 'Công ty CP Giấy An Phát' }],
      ['the tax code', { taxCode: '0101234568' }],
      ['the partner type', { kind: EPartnerKind.Individual }],
      ['"Nước ngoài"', { isForeign: true }],
    ])('is required once the edit changes %s, and leaves with it', (_box, change) => {
      const values = { ...VALUES, ...change };

      expect(getMessages({ ...values, reason: '  ' }, inBooks)).toEqual({
        reason: 'partner:reason.required',
      });
      expect(inBooks.parse({ ...values, reason: ' Sửa thông tin nhập sai ' })).toMatchObject({
        ...change,
        reason: 'Sửa thông tin nhập sai',
      });
    });

    it('is required to take out the tax code of a foreign partner', () => {
      const foreign = editPartnerFormSchema({ ...SAVED, isForeign: true }, true);

      expect(getMessages({ ...VALUES, isForeign: true, taxCode: ' ' }, foreign)).toEqual({
        reason: 'partner:reason.required',
      });
    });

    it.each<[string, typeof partnerFormSchema, TPartnerFormValues]>([
      [
        'another change, the name and the tax code typed again as they were',
        inBooks,
        {
          ...VALUES,
          name: ` ${VALUES.name} `,
          taxCode: ' 0101234567 ',
          address: '12 Tràng Tiền, Hà Nội',
        },
      ],
      [
        'a name from Excel on two lines, which its box shows on one',
        editPartnerFormSchema({ ...SAVED, name: 'Công ty TNHH\nGiấy An Phát' }, true),
        { ...VALUES, name: 'Công ty TNHH Giấy An Phát', address: '12 Tràng Tiền, Hà Nội' },
      ],
      [
        'a tax code still missing',
        editPartnerFormSchema({ ...SAVED, taxCode: null }, true),
        VALUES,
      ],
      [
        'the masked numbers of a person left as they came',
        editPartnerFormSchema(SAVED_INDIVIDUAL, true),
        MASKED_INDIVIDUAL,
      ],
      [
        'a partner no entry in the books names',
        editPartnerFormSchema(SAVED, false),
        { ...VALUES, isForeign: true },
      ],
    ])('is neither asked for nor sent for %s', (_edit, schemaOfEdit, values) => {
      expect(schemaOfEdit.parse(values)).not.toHaveProperty('reason');
      // Typed for a change taken back since.
      expect(schemaOfEdit.parse({ ...values, reason: 'Sửa lại' })).not.toHaveProperty('reason');
    });

    it('takes 1.000 characters, not 1.001 (QT-38)', () => {
      const longest = 'ệ'.repeat(PARTNER_UPDATE_REASON_MAX_LENGTH);
      const change = { ...VALUES, isForeign: true };

      expect(inBooks.parse({ ...change, reason: longest }).reason).toBe(longest);
      expect(getMessages({ ...change, reason: `${longest}ệ` }, inBooks)).toEqual({
        reason: 'partner:form.error.tooLong',
      });
    });
  });
});
