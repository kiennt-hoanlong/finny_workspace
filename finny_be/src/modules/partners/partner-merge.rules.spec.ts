import { EApiErrorCode, EPartnerIdentityField, EPartnerKind, EPartnerStatus } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import {
  findAliasesAdded,
  findIdentityMismatches,
  findMergeRefusal,
  IMergeBankAccount,
  IMergeCandidate,
  IMergeMembership,
  isBlockedByInternalCompany,
  pickSuggestedKeep,
  planMerge,
} from './partner-merge.rules';

const candidate = (code: string, change: Partial<IMergeCandidate> = {}): IMergeCandidate => ({
  id: `id-${code}`,
  code,
  name: `Đối tác ${code}`,
  status: EPartnerStatus.Active,
  kind: EPartnerKind.Organization,
  createdAt: new Date('2027-01-05T02:00:00Z'),
  internalCompanyId: null,
  isCustomer: false,
  isSupplier: false,
  shortName: null,
  taxCode: null,
  identityNo: null,
  otherIdentityNos: [],
  address: null,
  email: null,
  phone: null,
  contactName: null,
  receivableCreditDays: null,
  payableCreditDays: null,
  note: null,
  aliases: [],
  groups: [],
  bankAccounts: [],
  companySettings: [],
  ...change,
});

const member = (groupId: string, isActive = true): IMergeMembership => ({
  groupId,
  group: { isActive },
});

const account = (bankId: string, accountNo: string, isActive = true): IMergeBankAccount => ({
  bankId,
  foreignBankName: null,
  foreignSwiftCode: null,
  accountNo,
  branch: null,
  accountHolder: null,
  isActive,
});

const confirmation = (typedCode: string, verificationNote: string | null = null) => ({
  typedCode,
  verificationNote,
});

describe('partner merge rules (QT-13)', () => {
  const kept = candidate('DT00125', { taxCode: '0101234567' });
  const merged = candidate('DT00131', { taxCode: '0101234567' });

  describe('findMergeRefusal', () => {
    it('lets a pair merge when the code of the partner merged is typed', () => {
      expect(findMergeRefusal(kept, merged, confirmation('DT00131'))).toBeNull();
    });

    it.each([
      [
        'a partner of the pair is merged',
        candidate('DT00125', { status: EPartnerStatus.Merged }),
        merged,
        confirmation('DT00131'),
        HttpStatus.CONFLICT,
        EApiErrorCode.PartnerMerged,
      ],
      [
        'the pair differs in its internal company (2c)',
        candidate('DT00141', { internalCompanyId: 'mindra' }),
        candidate('DT00142'),
        confirmation('DT00142'),
        HttpStatus.CONFLICT,
        EApiErrorCode.PartnerMergeBlocked,
      ],
      [
        'the tax codes differ and no note is given (3b)',
        candidate('DT00126', { taxCode: '0101234567' }),
        candidate('DT00136', { taxCode: '0109999999' }),
        confirmation('DT00136'),
        HttpStatus.BAD_REQUEST,
        EApiErrorCode.PartnerMergeVerificationRequired,
      ],
      [
        'the code typed is the code of the partner kept (3c)',
        kept,
        merged,
        confirmation('DT00125'),
        HttpStatus.BAD_REQUEST,
        EApiErrorCode.PartnerMergeCodeMismatch,
      ],
    ])('refuses when %s', (_case, keptOne, mergedOne, input, status, code) => {
      const refusal = findMergeRefusal(keptOne, mergedOne, input);

      expect(refusal?.getStatus()).toBe(status);
      expect(refusal?.code).toBe(code);
    });

    it.each([' dt00131 ', 'Dt00131', 'DT00131 '])(
      'takes the code typed as %j, whatever its case and the spaces around it (QT-01)',
      (typedCode) => {
        expect(findMergeRefusal(kept, merged, confirmation(typedCode))).toBeNull();
      },
    );

    it('lets different tax codes merge with a verification note', () => {
      const first = candidate('DT00126', { taxCode: '0101234567' });
      const second = candidate('DT00136', { taxCode: '0109999999' });

      expect(findMergeRefusal(first, second, confirmation('DT00136', 'Đổi MST'))).toBeNull();
    });
  });

  describe('identity and internal company', () => {
    it('calls the tax codes mismatched only when both are there', () => {
      expect(findIdentityMismatches(kept, candidate('X', { taxCode: '0109999999' }))).toEqual([
        EPartnerIdentityField.TaxCode,
      ]);
      expect(findIdentityMismatches(kept, candidate('X'))).toEqual([]);
      expect(findIdentityMismatches(kept, merged)).toEqual([]);
    });

    it('calls the ID numbers mismatched too (QT-13.2 a)', () => {
      const person = (code: string, identityNo: string | null) =>
        candidate(code, { kind: EPartnerKind.Individual, identityNo });

      expect(
        findIdentityMismatches(person('KH-05', '001090012345'), person('KH-09', '001090099999')),
      ).toEqual([EPartnerIdentityField.IdentityNo]);
      expect(
        findIdentityMismatches(person('KH-05', '001090012345'), person('KH-09', null)),
      ).toEqual([]);
      expect(
        findMergeRefusal(
          person('KH-05', '001090012345'),
          person('KH-09', '001090099999'),
          confirmation('KH-09'),
        )?.code,
      ).toBe(EApiErrorCode.PartnerMergeVerificationRequired);
    });

    it('blocks a pair marked as different companies, or one marked and one not', () => {
      const hoanLong = candidate('A', { internalCompanyId: 'hoan-long' });

      expect(isBlockedByInternalCompany(hoanLong, candidate('B'))).toBe(true);
      expect(
        isBlockedByInternalCompany(hoanLong, candidate('B', { internalCompanyId: 'mindra' })),
      ).toBe(true);
      expect(
        isBlockedByInternalCompany(hoanLong, candidate('B', { internalCompanyId: 'hoan-long' })),
      ).toBe(false);
      expect(isBlockedByInternalCompany(candidate('A'), candidate('B'))).toBe(false);
    });
  });

  describe('pickSuggestedKeep', () => {
    it('keeps the partner created first, whichever side it is on', () => {
      const older = candidate('DT00125', { createdAt: new Date('2027-01-02T00:00:00Z') });
      const newer = candidate('DT00131', { createdAt: new Date('2027-01-12T00:00:00Z') });

      expect(pickSuggestedKeep(newer, older)).toBe(older);
      expect(pickSuggestedKeep(older, newer)).toBe(older);
    });

    it('breaks a tie by code', () => {
      expect(pickSuggestedKeep(merged, kept)).toBe(kept);
    });
  });

  describe('planMerge', () => {
    it('fills the empty fields only, and joins the roles (QT-13.3 d, e)', () => {
      const keptOne = candidate('DT00125', {
        isSupplier: true,
        address: '12 Láng Hạ',
        phone: null,
        receivableCreditDays: null,
        payableCreditDays: 0,
      });
      const mergedOne = candidate('DT00131', {
        isCustomer: true,
        address: 'Số 5 Kim Mã',
        phone: '0243888000',
        receivableCreditDays: 30,
        payableCreditDays: 45,
      });

      expect(planMerge(keptOne, mergedOne).fill).toEqual({
        phone: '0243888000',
        receivableCreditDays: 30,
        isCustomer: true,
      });
    });

    it('fills an empty ID number of an individual only (QT-13.3 e)', () => {
      const mergedOne = candidate('KH-09', {
        kind: EPartnerKind.Individual,
        identityNo: '001090012345',
      });

      expect(
        planMerge(candidate('KH-05', { kind: EPartnerKind.Individual }), mergedOne).fill,
      ).toEqual({ identityNo: '001090012345' });
      expect(planMerge(candidate('DT00125'), mergedOne).fill).toEqual({});
    });

    it('takes the active groups and the bank accounts the partner kept lacks', () => {
      const keptOne = candidate('DT00125', {
        groups: [member('vt')],
        bankAccounts: [account('vcb', '001')],
      });
      const mergedOne = candidate('DT00131', {
        groups: [member('vt'), member('ncc'), member('old', false)],
        bankAccounts: [account('vcb', '001'), account('vcb', '002', false), account('tcb', '001')],
      });

      const plan = planMerge(keptOne, mergedOne);

      expect(plan.groupIds).toEqual(['ncc']);
      expect(plan.bankAccounts).toEqual([account('vcb', '002', false), account('tcb', '001')]);
    });

    it('tells the accounts of foreign banks apart by their SWIFT codes (QT-08)', () => {
      const abroad = (foreignSwiftCode: string): IMergeBankAccount => ({
        ...account('foreign', 'DE89370400440532013000'),
        foreignBankName: 'Deutsche Bank',
        foreignSwiftCode,
      });

      const plan = planMerge(
        { ...kept, bankAccounts: [abroad('DEUTDEFFXXX')] },
        { ...merged, bankAccounts: [abroad('DEUTDEFF'), abroad('COBADEFF')] },
      );

      expect(plan.bankAccounts).toEqual([abroad('COBADEFF')]);
    });
  });

  describe('findAliasesAdded', () => {
    it('adds the name and the aliases of the partner merged, once, case and spaces ignored', () => {
      const keptOne = candidate('DT00125', {
        name: 'Công ty TNHH Vật tư Minh An',
        aliases: [{ name: 'Minh An' }],
      });
      const mergedOne = candidate('DT00131', {
        name: 'Cty Minh An',
        aliases: [{ name: 'minh  an' }, { name: 'CTY MINH AN' }, { name: 'VT Minh An' }],
      });

      expect(findAliasesAdded(keptOne, mergedOne)).toEqual([
        { name: 'Cty Minh An', nameKey: 'cty minh an' },
        { name: 'VT Minh An', nameKey: 'vt minh an' },
      ]);
    });
  });
});
