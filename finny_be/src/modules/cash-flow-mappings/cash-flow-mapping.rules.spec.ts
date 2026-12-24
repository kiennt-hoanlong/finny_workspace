import { ECashFlowClassification, ECashFlowDirection, EApiErrorCode } from '@finny/shared';
import {
  classifyCashFlowPart,
  composeSampleMoves,
  findMappingConflict,
  findMappingDeleteConflict,
  hasSampleMove,
  ICashFlowMappingRow,
  ICashFlowMappingTable,
  IMappingFacts,
  isCashAccount,
  isMappingKeyKept,
} from './cash-flow-mapping.rules';

const row = (overrides: Partial<ICashFlowMappingRow>): ICashFlowMappingRow => ({
  id: 'row',
  direction: ECashFlowDirection.Out,
  contraAccountId: 'acc-331',
  sampleEntryId: null,
  reportLineId: 'b03-02',
  isExcluded: false,
  label: '02 Tiền chi trả cho người cung cấp',
  ...overrides,
});

const tableOf = (rows: ICashFlowMappingRow[]): ICashFlowMappingTable => ({
  rows,
  chains: new Map([
    ['acc-3311', ['acc-3311', 'acc-331']],
    ['acc-331', ['acc-331']],
    ['acc-6427', ['acc-6427', 'acc-642']],
    ['acc-1331', ['acc-1331', 'acc-133']],
  ]),
});

describe('isCashAccount (QT-78)', () => {
  it('takes 111, 112, 113 and the accounts under them', () => {
    expect(['111', '1121', '113', '1122'].every(isCashAccount)).toBe(true);
    expect(['131', '331', '6427'].some(isCashAccount)).toBe(false);
  });
});

describe('classifyCashFlowPart (FIN-02 QT-90 d)', () => {
  const out331 = { direction: ECashFlowDirection.Out, contraAccountId: 'acc-3311' };

  it('takes the row of an account above the contra account', () => {
    expect(classifyCashFlowPart(out331, tableOf([row({})]), null)).toEqual({
      classification: ECashFlowClassification.Classified,
      indicatorId: 'b03-02',
      mappingRowId: 'row',
      mappingLabel: '02 Tiền chi trả cho người cung cấp',
    });
  });

  it('prefers the row of the template, then the nearest account', () => {
    const rows = [
      row({ id: 'parent' }),
      row({ id: 'own', contraAccountId: 'acc-3311', reportLineId: 'b03-03' }),
      row({ id: 'template', sampleEntryId: 'tpl', reportLineId: 'b03-05' }),
    ];
    expect(classifyCashFlowPart(out331, tableOf(rows), null).mappingRowId).toBe('own');
    expect(classifyCashFlowPart(out331, tableOf(rows), 'tpl').mappingRowId).toBe('template');
  });

  it('skips a row of the other direction or of another template', () => {
    const rows = [
      row({ direction: ECashFlowDirection.In }),
      row({ id: 'other', sampleEntryId: 'another' }),
    ];
    expect(classifyCashFlowPart(out331, tableOf(rows), 'tpl').classification).toBe(
      ECashFlowClassification.Unclassified,
    );
  });

  it('keeps a row that leaves the part out of B03', () => {
    expect(
      classifyCashFlowPart(out331, tableOf([row({ isExcluded: true, reportLineId: null })]), null),
    ).toMatchObject({ classification: ECashFlowClassification.Excluded, indicatorId: null });
  });
});

const { In, Out } = ECashFlowDirection;

describe('composeSampleMoves (Bảng 4.11a dòng 7)', () => {
  const line = (debit: string, credit: string) => ({
    debitAccount: { id: `acc-${debit}`, code: debit },
    creditAccount: { id: `acc-${credit}`, code: credit },
  });

  it('H34 reads the money in and out of the cash accounts, against the other side', () => {
    expect(
      composeSampleMoves([line('112', '2281'), line('112', '515'), line('635', '2281')]),
    ).toEqual([
      { direction: In, contraAccountId: 'acc-2281' },
      { direction: In, contraAccountId: 'acc-515' },
    ]);
    expect(composeSampleMoves([line('331', '1121')])).toEqual([
      { direction: Out, contraAccountId: 'acc-331' },
    ]);
  });

  it('E47 reads both sides of a move between two cash accounts', () => {
    expect(composeSampleMoves([line('112', '111')])).toEqual([
      { direction: In, contraAccountId: 'acc-111' },
      { direction: Out, contraAccountId: 'acc-112' },
    ]);
  });

  it('E56 reads nothing from an entry without a cash account', () => {
    expect(composeSampleMoves([line('6427', '331')])).toEqual([]);
  });
});

describe('hasSampleMove (4.19 5d, issue #70)', () => {
  const moves = composeSampleMoves([
    {
      debitAccount: { id: 'acc-112', code: '112' },
      creditAccount: { id: 'acc-2281', code: '2281' },
    },
  ]);
  const chains = new Map([['acc-2281', ['acc-2281', 'acc-228']]]);

  it('E33 fits the account of the entry or one above it', () => {
    expect(hasSampleMove({ direction: In, contraAccountId: 'acc-2281' }, moves, chains)).toBe(true);
    expect(hasSampleMove({ direction: In, contraAccountId: 'acc-228' }, moves, chains)).toBe(true);
  });

  it('R42, R43 fits neither another account nor the other direction', () => {
    expect(hasSampleMove({ direction: In, contraAccountId: 'acc-331' }, moves, chains)).toBe(false);
    expect(hasSampleMove({ direction: Out, contraAccountId: 'acc-228' }, moves, chains)).toBe(
      false,
    );
  });
});

describe('findMappingConflict (4.19 bước 5, the diagram)', () => {
  const VALID: IMappingFacts = {
    direction: Out,
    account: { code: '331', companyName: null, isActive: true, isKept: false },
    entry: null,
    indicator: { code: '02', isTotal: false },
    isExcluded: false,
    isTaken: false,
  };
  const entry = { code: 'NV060', isActive: true, isKept: false, isMatching: true };
  const conflictOf = (overrides: Partial<IMappingFacts>) =>
    findMappingConflict({ ...VALID, ...overrides });

  it('lets a complete row through, "Không tính" too', () => {
    expect(conflictOf({})).toBeNull();
    expect(conflictOf({ entry })).toBeNull();
    expect(conflictOf({ indicator: null, isExcluded: true })).toBeNull();
  });

  it('R35, R36 5a names the row there is, with its sample entry', () => {
    expect(conflictOf({ isTaken: true })).toEqual({
      code: EApiErrorCode.CashFlowMappingTaken,
      mentions: [Out, '331', ''],
    });
    expect(conflictOf({ isTaken: true, entry })?.mentions).toEqual([Out, '331', 'NV060']);
  });

  it('E34 5b comes before 5c, and names the company', () => {
    expect(
      conflictOf({
        account: { code: '64171', companyName: 'Hoàn Long', isActive: true, isKept: false },
        indicator: { code: '20', isTotal: true },
      }),
    ).toEqual({
      code: EApiErrorCode.CashFlowMappingAccountPrivate,
      mentions: ['64171', 'Hoàn Long'],
    });
  });

  it('R38, E54 a stopped account is refused only when chosen anew', () => {
    const stopped = { code: '419', companyName: null, isActive: false, isKept: false };
    expect(conflictOf({ account: stopped })).toEqual({
      code: EApiErrorCode.CashFlowMappingAccountInactive,
      mentions: ['419'],
    });
    expect(conflictOf({ account: { ...stopped, isKept: true } })).toBeNull();
  });

  it('R39 5c a total line; R40 line 60 has its own sentence', () => {
    expect(conflictOf({ indicator: { code: '20', isTotal: true } })).toEqual({
      code: EApiErrorCode.CashFlowMappingLineIsTotal,
      mentions: ['20'],
    });
    expect(conflictOf({ indicator: { code: '60', isTotal: false } })).toEqual({
      code: EApiErrorCode.CashFlowMappingLineNotMapped,
      mentions: ['60'],
    });
  });

  it('R44 a stopped sample entry chosen anew; R42 5d one without the cash line', () => {
    expect(conflictOf({ entry: { ...entry, isActive: false } })?.code).toBe(
      EApiErrorCode.CashFlowMappingEntryInactive,
    );
    expect(conflictOf({ entry: { ...entry, isActive: false, isKept: true } })).toBeNull();
    expect(conflictOf({ entry: { ...entry, code: 'NV008', isMatching: false } })).toEqual({
      code: EApiErrorCode.CashFlowMappingEntryMismatch,
      mentions: ['NV008', '331'],
    });
  });

  it('R45, R46, R47 5e names every empty field in the order of the form', () => {
    expect(conflictOf({ direction: null, indicator: null })).toEqual({
      code: EApiErrorCode.CashFlowMappingFieldRequired,
      mentions: ['direction', 'indicatorId'],
    });
    expect(conflictOf({ account: null })?.mentions).toEqual(['contraAccountId']);
    expect(conflictOf({ indicator: null })?.mentions).toEqual(['indicatorId']);
  });
});

describe('isMappingKeyKept, findMappingDeleteConflict (QT-90 e)', () => {
  const key = { direction: Out, contraAccountId: 'acc-331', sampleEntryId: null };

  it('R48 a preloaded row keeps its direction, account and sample entry', () => {
    expect(isMappingKeyKept(key, { ...key })).toBe(true);
    expect(isMappingKeyKept(key, { ...key, direction: In })).toBe(false);
    expect(isMappingKeyKept(key, { ...key, contraAccountId: 'acc-131' })).toBe(false);
    expect(isMappingKeyKept(key, { ...key, sampleEntryId: 'se-1' })).toBe(false);
  });

  it('R51 7a a preloaded row is not deleted', () => {
    expect(findMappingDeleteConflict({ isSeeded: true })?.code).toBe(
      EApiErrorCode.CashFlowMappingSeeded,
    );
    expect(findMappingDeleteConflict({ isSeeded: false })).toBeNull();
  });
});
