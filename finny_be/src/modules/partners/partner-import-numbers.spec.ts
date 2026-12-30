import {
  EPartnerDuplicateSignal,
  EPartnerImportColumn,
  maskPartnerNumber,
  TPartnerImportCells,
} from '@finny/shared';
import { maskPersonalNumbers } from './partner-import-numbers';

const { Name, Kind, TaxCode, IdentityNo, BankAccountNo } = EPartnerImportColumn;
const NOBODY = new Set<string>();
const NO_SIGNAL = new Set<EPartnerDuplicateSignal>();

const ORGANIZATION: TPartnerImportCells = {
  [Name]: 'Công ty Hàng 1',
  [Kind]: 'Tổ chức',
  [TaxCode]: '0101234567',
  [BankAccountNo]: '0021000987654',
};

describe('maskPersonalNumbers (FIN-03 QT-34)', () => {
  it('shows the numbers of an organization as typed (d)', () => {
    expect(maskPersonalNumbers(ORGANIZATION, NOBODY, NO_SIGNAL)).toEqual(ORGANIZATION);
  });

  it.each(['Cá nhân', 'Cá nhân KD', undefined])(
    'masks every number of a row whose kind reads %j (a)',
    (kind) => {
      const cells = {
        [Name]: 'Trần Thị Bình',
        ...(kind === undefined ? {} : { [Kind]: kind }),
        [TaxCode]: '8001234567',
        [IdentityNo]: '001090054321',
        [BankAccountNo]: '6868',
      };

      expect(maskPersonalNumbers(cells, NOBODY, NO_SIGNAL)).toEqual({
        ...cells,
        [TaxCode]: '******4567',
        [IdentityNo]: '********4321',
        [BankAccountNo]: '****',
      });
    },
  );

  it.each([
    '0021000987654',
    ' 0021000987654 ',
    '0021 0009 87654',
    '0021-0009.87654',
    'STK 0021 0009 87654',
    '0021000987654 (VCB)',
    '0021000987654; 19036868686868',
  ])('masks the account %j of an organization once it is a person’s (a)', (typed) => {
    const cells = { ...ORGANIZATION, [BankAccountNo]: typed };

    expect(maskPersonalNumbers(cells, new Set(['0021000987654']), NO_SIGNAL)).toEqual({
      ...cells,
      [BankAccountNo]: maskPartnerNumber(typed),
    });
  });

  it('masks the ID number of an organization, as only a person has one (a)', () => {
    const cells = { ...ORGANIZATION, [IdentityNo]: '001090054321' };

    expect(maskPersonalNumbers(cells, NOBODY, NO_SIGNAL)).toEqual({
      ...cells,
      [IdentityNo]: '********4321',
    });
  });

  it('masks an ID number typed as the tax code of an organization (a)', () => {
    const cells = { ...ORGANIZATION, [TaxCode]: '001090054321' };

    expect(maskPersonalNumbers(cells, new Set(['001090054321']), NO_SIGNAL)).toEqual({
      ...cells,
      [TaxCode]: '********4321',
    });
  });

  it('masks the number a person was found by, though the directory has it no more (a)', () => {
    const matched = new Set([EPartnerDuplicateSignal.BankAccount, EPartnerDuplicateSignal.Phone]);

    expect(maskPersonalNumbers(ORGANIZATION, NOBODY, matched)).toEqual({
      ...ORGANIZATION,
      [BankAccountNo]: '*********7654',
    });
  });
});
