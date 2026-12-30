import {
  EAuditAction,
  EAuditObjectType,
  EPartnerHistoryAct,
  EPartnerHistoryField,
  EPartnerHistorySubject,
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  ERecordFileCategory,
} from '@finny/shared';
import {
  collectPartnerHistoryReferences,
  IPartnerHistoryLine,
  IPartnerHistoryPage,
  toPartnerHistoryEntry,
} from './partner-history.rules';

const {
  Partner,
  PartnerAlias,
  PartnerAttachment,
  PartnerBankAccount,
  PartnerCodeChange,
  PartnerCompanySetting,
  PartnerMergeSuggestion,
} = EAuditObjectType;

const line = (overrides: Partial<IPartnerHistoryLine>): IPartnerHistoryLine => ({
  seq: 41,
  occurredAt: new Date('2027-01-06T01:05:00.000Z'),
  actorName: 'Kế toán trưởng',
  companyId: null,
  action: EAuditAction.Update,
  objectType: Partner,
  objectId: 'pt-125',
  before: null,
  after: null,
  ...overrides,
});

/** The log keeps a personal number encrypted: here, between brackets. */
const sealed = (value: string): string => `<${value}>`;

const page = (overrides: Partial<IPartnerHistoryPage> = {}): IPartnerHistoryPage => ({
  kind: EPartnerKind.Organization,
  kindChanges: [],
  decrypt: (stored) => stored.slice(1, -1),
  names: {
    PARTNER: new Map([
      ['pt-125', 'DT00125 Công ty TNHH Vật tư Minh An'],
      ['pt-131', 'DT00131 Cty Minh An'],
      ['pt-200', 'DT00200 Minh An Group'],
    ]),
    COMPANY: new Map([
      ['co-hl', 'Hoàn Long'],
      ['co-mdr', 'Mindra'],
    ]),
    GROUP: new Map([
      ['g-vt', 'VT Vật tư xây dựng'],
      ['g-dv', 'DV Dịch vụ'],
    ]),
    BANK: new Map([['b-vcb', 'Vietcombank']]),
    FILE: new Map([['f-khung', 'HopDongKhung-MinhAn.pdf']]),
  },
  accountNos: new Map(),
  viewedCompanyIds: new Set(['co-hl', 'co-mdr']),
  importName: null,
  ...overrides,
});

const changesOf = (
  overrides: Partial<IPartnerHistoryLine>,
  context?: Partial<IPartnerHistoryPage>,
) => toPartnerHistoryEntry(line(overrides), page(context)).changes;

describe('partner history rules (FIN-03 UC 4.3 step 3)', () => {
  describe('the partner itself', () => {
    it('lists what a creation filled in, in the order of the form, and the import it came from', () => {
      const entry = toPartnerHistoryEntry(
        line({
          action: EAuditAction.Create,
          after: {
            status: EPartnerStatus.Active,
            source: EPartnerSource.Excel,
            groupIds: ['g-vt', 'g-dv'],
            payableCreditDays: 30,
            receivableCreditDays: null,
            internalCompanyId: null,
            isSupplier: true,
            isCustomer: false,
            otherIdentityNos: [],
            identityNo: null,
            taxCode: '0312345678',
            isForeign: false,
            kind: EPartnerKind.Organization,
            shortName: null,
            name: 'Công ty TNHH Vật tư Minh An',
            code: 'DT00125',
            mergedIntoId: null,
          },
        }),
        page({ importName: 'DanhBaDoiTac-MISA.xlsx' }),
      );

      expect(entry).toMatchObject({
        id: '41-0',
        occurredAt: '2027-01-06T01:05:00.000Z',
        actorName: 'Kế toán trưởng',
        act: EPartnerHistoryAct.Create,
        subject: EPartnerHistorySubject.Partner,
        subjectName: null,
        companyName: null,
        importName: 'DanhBaDoiTac-MISA.xlsx',
      });
      const added = (field: EPartnerHistoryField, after: string | boolean) => ({
        field,
        before: null,
        after,
      });
      expect(entry.changes).toEqual([
        added(EPartnerHistoryField.Code, 'DT00125'),
        added(EPartnerHistoryField.Name, 'Công ty TNHH Vật tư Minh An'),
        added(EPartnerHistoryField.Kind, EPartnerKind.Organization),
        added(EPartnerHistoryField.IsForeign, false),
        added(EPartnerHistoryField.TaxCode, '0312345678'),
        added(EPartnerHistoryField.IsCustomer, false),
        added(EPartnerHistoryField.IsSupplier, true),
        added(EPartnerHistoryField.DefaultPayableCreditDays, '30'),
        added(EPartnerHistoryField.Groups, 'DV Dịch vụ, VT Vật tư xây dựng'),
        added(EPartnerHistoryField.Source, EPartnerSource.Excel),
        added(EPartnerHistoryField.Status, EPartnerStatus.Active),
      ]);
    });

    it('shows of an edit what changed, a value emptied as empty', () => {
      const entry = toPartnerHistoryEntry(
        line({
          before: { payableCreditDays: 30, note: null, internalCompanyId: 'co-mdr' },
          after: { payableCreditDays: 45, note: 'Chỉ nhận chuyển khoản', internalCompanyId: null },
        }),
        page({ importName: 'DanhBaDoiTac-MISA.xlsx' }),
      );

      expect(entry.act).toBe(EPartnerHistoryAct.Update);
      expect(entry.importName).toBeNull();
      expect(entry.changes).toEqual([
        { field: EPartnerHistoryField.InternalCompany, before: 'Mindra', after: null },
        { field: EPartnerHistoryField.DefaultPayableCreditDays, before: '30', after: '45' },
        { field: EPartnerHistoryField.Note, before: null, after: 'Chỉ nhận chuyển khoản' },
      ]);
    });

    it('shows an old code taken off as an edit that leaves none (step 7)', () => {
      const entry = toPartnerHistoryEntry(
        line({ before: { oldCode: 'DT00131' }, after: { oldCode: null } }),
        page(),
      );

      expect(entry).toMatchObject({
        act: EPartnerHistoryAct.Update,
        subject: EPartnerHistorySubject.Partner,
        subjectName: null,
        changes: [{ field: EPartnerHistoryField.OldCode, before: 'DT00131', after: null }],
      });
    });

    it('reads a partner merged as a merge into the one kept', () => {
      const entry = toPartnerHistoryEntry(
        line({
          before: { status: EPartnerStatus.Active, mergedIntoId: null },
          after: { status: EPartnerStatus.Merged, mergedIntoId: 'pt-125' },
        }),
        page(),
      );

      expect(entry.act).toBe(EPartnerHistoryAct.Merge);
      expect(entry.changes).toEqual([
        {
          field: EPartnerHistoryField.Status,
          before: EPartnerStatus.Active,
          after: EPartnerStatus.Merged,
        },
        {
          field: EPartnerHistoryField.MergedInto,
          before: null,
          after: 'DT00125 Công ty TNHH Vật tư Minh An',
        },
      ]);
    });

    it('reads as an edit that the partner it was merged into was merged in turn', () => {
      const entry = toPartnerHistoryEntry(
        line({ before: { mergedIntoId: 'pt-125' }, after: { mergedIntoId: 'pt-200' } }),
        page(),
      );

      expect(entry.act).toBe(EPartnerHistoryAct.Update);
      expect(entry.changes).toEqual([
        {
          field: EPartnerHistoryField.MergedInto,
          before: 'DT00125 Công ty TNHH Vật tư Minh An',
          after: 'DT00200 Minh An Group',
        },
      ]);
    });
  });

  describe('a merge into the partner', () => {
    const merge = (verificationNote: string | null) =>
      toPartnerHistoryEntry(
        line({
          action: EAuditAction.Approve,
          objectType: PartnerMergeSuggestion,
          objectId: 'pms-1',
          before: { status: 'PENDING' },
          after: {
            status: 'MERGED',
            keptPartnerId: 'pt-125',
            mergedPartnerId: 'pt-131',
            verificationNote,
          },
        }),
        page(),
      );

    it('names the partner merged', () => {
      expect(merge(null)).toMatchObject({
        act: EPartnerHistoryAct.Merge,
        subject: EPartnerHistorySubject.Partner,
        changes: [
          {
            field: EPartnerHistoryField.MergedPartner,
            before: null,
            after: 'DT00131 Cty Minh An',
          },
        ],
      });
    });

    it('adds what the accountant checked, when they had to say it (QT-13.2 d)', () => {
      expect(merge('Đã gọi kế toán của đối tác').changes?.at(-1)).toEqual({
        field: EPartnerHistoryField.VerificationNote,
        before: null,
        after: 'Đã gọi kế toán của đối tác',
      });
    });
  });

  describe('the numbers of a person (QT-34 a)', () => {
    const person = { kind: EPartnerKind.Individual };

    it('shows an ID number, the other ones and a tax code by their last 4 digits', () => {
      expect(
        changesOf(
          {
            before: { identityNo: null, otherIdentityNos: sealed('[]'), personalTaxCode: null },
            after: {
              identityNo: sealed('001090012345'),
              otherIdentityNos: sealed('["012345678","B1234567"]'),
              personalTaxCode: sealed('8012345678'),
            },
          },
          person,
        ),
      ).toEqual([
        { field: EPartnerHistoryField.TaxCode, before: null, after: '******5678' },
        { field: EPartnerHistoryField.IdentityNo, before: null, after: '********2345' },
        {
          field: EPartnerHistoryField.OtherIdentityNos,
          before: null,
          after: '*****5678, ****4567',
        },
      ]);
    });

    it('masks what was logged in full while the partner was an organization', () => {
      expect(
        changesOf({ before: { taxCode: '0312345678' }, after: { taxCode: '0312345679' } }, person),
      ).toEqual([
        { field: EPartnerHistoryField.TaxCode, before: '******5678', after: '******5679' },
      ]);
    });

    it('does not call a tax code changed when only the kind did', () => {
      expect(
        changesOf({
          before: {
            kind: EPartnerKind.Individual,
            personalTaxCode: sealed('8012345678'),
            taxCode: null,
          },
          after: {
            kind: EPartnerKind.Organization,
            personalTaxCode: null,
            taxCode: '8012345678',
          },
        }),
      ).toEqual([
        {
          field: EPartnerHistoryField.Kind,
          before: EPartnerKind.Individual,
          after: EPartnerKind.Organization,
        },
      ]);
    });
  });

  describe('a bank account', () => {
    const account = {
      objectType: PartnerBankAccount,
      objectId: 'pba-1',
      action: EAuditAction.Create,
      after: {
        partnerId: 'pt-125',
        isActive: true,
        isDefault: true,
        accountHolder: 'CONG TY MINH AN',
        branch: null,
        accountNo: sealed('0011004567890'),
        foreignSwiftCode: null,
        foreignBankName: null,
        bankId: 'b-vcb',
      },
    };

    it('is named by its number, in full for an organization (QT-34 d)', () => {
      const entry = toPartnerHistoryEntry(line(account), page());

      expect(entry).toMatchObject({
        act: EPartnerHistoryAct.Create,
        subject: EPartnerHistorySubject.BankAccount,
        subjectName: '0011004567890',
      });
      expect(entry.changes).toEqual([
        { field: EPartnerHistoryField.Bank, before: null, after: 'Vietcombank' },
        { field: EPartnerHistoryField.AccountNo, before: null, after: '0011004567890' },
        { field: EPartnerHistoryField.AccountHolder, before: null, after: 'CONG TY MINH AN' },
        { field: EPartnerHistoryField.IsDefault, before: null, after: true },
        { field: EPartnerHistoryField.IsActive, before: null, after: true },
      ]);
    });

    it('is masked for a person, in its name and in its field', () => {
      const entry = toPartnerHistoryEntry(line(account), page({ kind: EPartnerKind.Individual }));

      expect(entry.subjectName).toBe('*********7890');
      expect(entry.changes).toContainEqual({
        field: EPartnerHistoryField.AccountNo,
        before: null,
        after: '*********7890',
      });
      expect(JSON.stringify(entry)).not.toContain('0011004567890');
    });

    it('stays masked on the lines written while the partner was a person', () => {
      const { Individual, Organization } = EPartnerKind;
      const inFull = '0011004567890';
      const masked = '*********7890';
      const shownAt = (seq: number, context: Partial<IPartnerHistoryPage>) => {
        const { subjectName, changes } = toPartnerHistoryEntry(
          line({ ...account, seq }),
          page(context),
        );
        const accountNo = changes?.find(({ field }) => field === EPartnerHistoryField.AccountNo);
        expect(accountNo?.after).toBe(subjectName);
        return subjectName;
      };

      // An organization at first, a person from line 20 to line 50, an organization again.
      const kindChanges = [
        { seq: 20, from: Organization },
        { seq: 50, from: Individual },
      ];
      expect([10, 41, 60].map((seq) => shownAt(seq, { kindChanges }))).toEqual([
        inFull,
        masked,
        inFull,
      ]);
      // Every number of a partner that is a person now is a person's.
      const person = { kind: Individual, kindChanges: kindChanges.slice(0, 1) };
      expect([10, 41].map((seq) => shownAt(seq, person))).toEqual([masked, masked]);
    });

    it('takes from elsewhere the number an edit does not hold', () => {
      const edit = line({
        ...account,
        action: EAuditAction.Update,
        before: { partnerId: 'pt-125', isDefault: true },
        after: { partnerId: 'pt-125', isDefault: false },
      });

      expect(collectPartnerHistoryReferences([edit, line(account)]).accountIds).toEqual(['pba-1']);
      expect(
        toPartnerHistoryEntry(edit, page({ accountNos: new Map([['pba-1', '0011004567890']]) })),
      ).toMatchObject({
        act: EPartnerHistoryAct.Update,
        subjectName: '0011004567890',
        changes: [{ field: EPartnerHistoryField.IsDefault, before: true, after: false }],
      });
    });

    it('has no name when the log no longer says the number', () => {
      const edit = line({ ...account, before: { isActive: true }, after: { isActive: false } });
      expect(toPartnerHistoryEntry(edit, page()).subjectName).toBeNull();
    });
  });

  describe('a file', () => {
    const file = { objectType: PartnerAttachment, objectId: 'pat-1' };
    const link = { partnerId: 'pt-125', storedFileId: 'f-khung' };
    const said = { ...link, category: ERecordFileCategory.Contract, note: null };

    it('is named when it is attached and taken off, with what was said of it', () => {
      const attached = toPartnerHistoryEntry(
        line({ ...file, action: EAuditAction.Create, after: said }),
        page(),
      );
      const takenOff = toPartnerHistoryEntry(
        line({ ...file, action: EAuditAction.Delete, before: said }),
        page(),
      );

      expect(attached).toMatchObject({
        act: EPartnerHistoryAct.AttachFile,
        subject: EPartnerHistorySubject.Attachment,
        subjectName: 'HopDongKhung-MinhAn.pdf',
        changes: [
          { field: EPartnerHistoryField.FileName, before: null, after: 'HopDongKhung-MinhAn.pdf' },
          {
            field: EPartnerHistoryField.FileCategory,
            before: null,
            after: ERecordFileCategory.Contract,
          },
        ],
      });
      expect(takenOff).toMatchObject({
        act: EPartnerHistoryAct.DetachFile,
        subjectName: 'HopDongKhung-MinhAn.pdf',
      });
    });

    it('says of an edit what changed, not the file, which both sides name', () => {
      const edit = line({
        ...file,
        before: { ...link, note: null },
        after: { ...link, note: 'Hợp đồng khung mua vật tư năm 2027' },
      });

      expect(collectPartnerHistoryReferences([edit]).ids.FILE).toEqual(['f-khung']);
      expect(toPartnerHistoryEntry(edit, page())).toMatchObject({
        act: EPartnerHistoryAct.UpdateFile,
        subjectName: 'HopDongKhung-MinhAn.pdf',
        changes: [
          {
            field: EPartnerHistoryField.Note,
            before: null,
            after: 'Hợp đồng khung mua vật tư năm 2027',
          },
        ],
      });
    });
  });

  it('names the alias added and removed', () => {
    const values = { partnerId: 'pt-125', name: 'Cty Thiết bị An Phú' };
    const alias = { objectType: PartnerAlias, objectId: 'pa-1' };

    expect(
      toPartnerHistoryEntry(line({ ...alias, action: EAuditAction.Create, after: values }), page()),
    ).toMatchObject({
      act: EPartnerHistoryAct.Create,
      subject: EPartnerHistorySubject.Alias,
      subjectName: 'Cty Thiết bị An Phú',
      changes: [{ field: EPartnerHistoryField.Alias, before: null, after: 'Cty Thiết bị An Phú' }],
    });
    expect(
      toPartnerHistoryEntry(
        line({ ...alias, action: EAuditAction.Delete, before: values }),
        page(),
      ),
    ).toMatchObject({
      act: EPartnerHistoryAct.Delete,
      subjectName: 'Cty Thiết bị An Phú',
      changes: [{ field: EPartnerHistoryField.Alias, before: 'Cty Thiết bị An Phú', after: null }],
    });
  });

  describe('what a company sets for the partner', () => {
    const setting = { objectType: PartnerCompanySetting, objectId: 'pcs-1', companyId: 'co-mdr' };
    const values = {
      partnerId: 'pt-125',
      companyId: 'co-mdr',
      receivableAccountCode: null,
      payableAccountCode: null,
      creditLimit: '500000000',
      receivableCreditDays: null,
      payableCreditDays: 30,
    };
    const filled = [
      { field: EPartnerHistoryField.CreditLimit, before: null, after: '500000000' },
      { field: EPartnerHistoryField.PayableCreditDays, before: null, after: '30' },
    ];

    it('is an edit from the first value saved to the last one emptied', () => {
      expect(
        toPartnerHistoryEntry(
          line({ ...setting, action: EAuditAction.Create, after: values }),
          page(),
        ),
      ).toMatchObject({
        act: EPartnerHistoryAct.Update,
        subject: EPartnerHistorySubject.CompanySetting,
        subjectName: null,
        companyName: 'Mindra',
        changes: filled,
      });
      expect(
        toPartnerHistoryEntry(
          line({ ...setting, action: EAuditAction.Delete, before: values }),
          page(),
        ),
      ).toMatchObject({
        act: EPartnerHistoryAct.Update,
        changes: filled.map(({ field, after }) => ({ field, before: after, after: null })),
      });
    });

    it('keeps its row without the values for whoever may not see that company (QT-19 b)', () => {
      const entry = toPartnerHistoryEntry(
        line({
          ...setting,
          before: { payableCreditDays: 45 },
          after: { payableCreditDays: 60 },
        }),
        page({ viewedCompanyIds: new Set(['co-hl']) }),
      );

      expect(entry).toEqual({
        id: '41-0',
        occurredAt: '2027-01-06T01:05:00.000Z',
        actorName: 'Kế toán trưởng',
        act: EPartnerHistoryAct.Update,
        subject: EPartnerHistorySubject.CompanySetting,
        subjectName: null,
        companyName: 'Mindra',
        importName: null,
        changes: null,
      });
    });
  });

  it('collects what the lines point to, each once', () => {
    const { ids, accountIds } = collectPartnerHistoryReferences([
      line({
        before: { groupIds: ['g-vt'], internalCompanyId: null, mergedIntoId: 'pt-125' },
        after: { groupIds: ['g-vt', 'g-dv'], internalCompanyId: 'co-hl', mergedIntoId: 'pt-200' },
      }),
      line({ objectType: PartnerCompanySetting, companyId: 'co-mdr', after: {} }),
      line({ objectType: PartnerMergeSuggestion, after: { mergedPartnerId: 'pt-131' } }),
      line({
        objectType: PartnerBankAccount,
        after: { bankId: 'b-vcb', accountNo: sealed('0011004567890') },
      }),
    ]);

    expect(ids).toEqual({
      PARTNER: ['pt-125', 'pt-200', 'pt-131'],
      COMPANY: ['co-hl', 'co-mdr'],
      GROUP: ['g-vt', 'g-dv'],
      BANK: ['b-vcb'],
      FILE: [],
    });
    expect(accountIds).toEqual([]);
  });

  it('refuses a line that is not of the history', () => {
    expect(() => toPartnerHistoryEntry(line({ objectType: PartnerCodeChange }), page())).toThrow(
      'The history of a partner has no line of PARTNER_CODE_CHANGE',
    );
  });
});
