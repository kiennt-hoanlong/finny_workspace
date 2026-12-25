import {
  EApiErrorCode,
  ECatalogStatus,
  ECatalogStatusFilter,
  ESampleEntryOrigin,
} from '@finny/shared';
import {
  composeNextSampleEntryCode,
  findCatalogConflict,
  findCodeLockConflict,
  findDeleteConflict,
  findLineAccountConflict,
  findSaveConflict,
  findStatusConflict,
  ISampleEntryMatchFacts,
  ISaveFacts,
  matchesSampleEntryQuery,
} from './sample-entry.rules';

const { Active, Inactive } = ECatalogStatus;

const line = (
  lineNo: number,
  debit: string | null = 'a-debit',
  credit: string | null = 'a-credit',
) => ({
  lineNo,
  debitAccountId: debit,
  creditAccountId: credit,
});

const save = (overrides: Partial<ISaveFacts> = {}): ISaveFacts => ({
  code: 'NV104',
  isCodeNew: true,
  name: 'Trả tiền thuê kho',
  lines: [line(1), line(2)],
  isCodeTaken: false,
  ...overrides,
});

describe('findSaveConflict (4.11 bước 4, diagram order 4d, 4e, 4a, 4b, 4c)', () => {
  it('H04 accepts a named entry with full lines', () => {
    expect(findSaveConflict(save())).toBeNull();
  });

  it('R01, R02 refuse an empty name with 4d', () => {
    expect(findSaveConflict(save({ name: '' }))?.code).toBe(EApiErrorCode.SampleEntryNameRequired);
    expect(findSaveConflict(save({ name: '   ' }))?.code).toBe(
      EApiErrorCode.SampleEntryNameRequired,
    );
  });

  it('R04 refuses two lines with the same number with 4e, naming the number', () => {
    expect(findSaveConflict(save({ lines: [line(1), line(2), line(2)] }))).toEqual({
      code: EApiErrorCode.SampleEntryLineNoTaken,
      mentions: ['2'],
    });
  });

  it('E05 accepts numbers with gaps', () => {
    expect(findSaveConflict(save({ lines: [line(1), line(5)] }))).toBeNull();
  });

  it('R05 refuses a code in use with 4a, naming it (MSG-CHUNG-24)', () => {
    expect(findSaveConflict(save({ isCodeTaken: true }))).toEqual({
      code: EApiErrorCode.SampleEntryCodeTaken,
      mentions: ['NV104'],
    });
  });

  it.each(['NV001', 'NV060', 'NV103', 'nv060'])(
    'R13, R15 refuses %s, kept for the entries Finny loads, with 4a1',
    (code) => {
      expect(findSaveConflict(save({ code }))).toEqual({
        code: EApiErrorCode.SampleEntryCodeReserved,
        mentions: [code],
      });
    },
  );

  it.each(['NV104', 'NV000', 'NV60', 'NV0601', 'NV060A', 'BH-01'])(
    'E48, E49 takes %s, outside NV001 to NV103',
    (code) => {
      expect(findSaveConflict(save({ code }))).toBeNull();
    },
  );

  it('R14 tells a code of the range that exists 4a, not 4a1', () => {
    expect(findSaveConflict(save({ code: 'NV005', isCodeTaken: true }))?.code).toBe(
      EApiErrorCode.SampleEntryCodeTaken,
    );
  });

  it('E47, E50 lets an entry keep the code it has in the range', () => {
    expect(findSaveConflict(save({ code: 'NV060', isCodeNew: false }))).toBeNull();
  });

  it('R07 refuses an entry without lines with 4b', () => {
    expect(findSaveConflict(save({ lines: [] }))?.code).toBe(EApiErrorCode.SampleEntryNoLines);
  });

  it('R08, R09 refuse a line without its debit or its credit account with 4c', () => {
    expect(findSaveConflict(save({ lines: [line(1), line(2, null)] }))?.code).toBe(
      EApiErrorCode.SampleEntryLineAccountMissing,
    );
    expect(findSaveConflict(save({ lines: [line(1, 'a', null)] }))?.code).toBe(
      EApiErrorCode.SampleEntryLineAccountMissing,
    );
  });

  it('R47 names only the first refusal of the diagram', () => {
    expect(findSaveConflict(save({ name: '', isCodeTaken: true, lines: [] }))?.code).toBe(
      EApiErrorCode.SampleEntryNameRequired,
    );
    expect(findSaveConflict(save({ isCodeTaken: true, lines: [line(1), line(1)] }))?.code).toBe(
      EApiErrorCode.SampleEntryLineNoTaken,
    );
    expect(findSaveConflict(save({ isCodeTaken: true, lines: [] }))?.code).toBe(
      EApiErrorCode.SampleEntryCodeTaken,
    );
  });
});

describe('findLineAccountConflict (QT-04, QT-02 b)', () => {
  const account = (overrides = {}) => ({
    id: 'a1',
    code: '6427',
    isShared: true,
    isActive: true,
    isKept: false,
    ...overrides,
  });

  it('H04 accepts shared active accounts', () => {
    expect(findLineAccountConflict([account()])).toBeNull();
  });

  it('R13 refuses an account of a company, naming it', () => {
    expect(findLineAccountConflict([account({ code: '64279', isShared: false })])).toEqual({
      code: EApiErrorCode.SampleEntryAccountNotAllowed,
      mentions: ['64279'],
    });
  });

  it('R14 refuses an inactive account the entry does not have yet', () => {
    expect(findLineAccountConflict([account({ isActive: false })])?.code).toBe(
      EApiErrorCode.SampleEntryAccountNotAllowed,
    );
  });

  it('H22 keeps an inactive account the entry already has', () => {
    expect(findLineAccountConflict([account({ isActive: false, isKept: true })])).toBeNull();
  });

  it('R13 refuses a company account even when the entry had it', () => {
    expect(findLineAccountConflict([account({ isShared: false, isKept: true })])).not.toBeNull();
  });
});

describe('findCatalogConflict (QT-02 b)', () => {
  const voucherType = { kind: 'voucherType' as const, code: 'TU', isActive: true, isKept: false };
  const expenseItem = {
    kind: 'expenseItem' as const,
    code: 'VP-CU',
    isActive: true,
    isKept: false,
  };

  it('H04 accepts an active voucher type and expense item, or none', () => {
    expect(findCatalogConflict([voucherType, expenseItem])).toBeNull();
    expect(findCatalogConflict([])).toBeNull();
  });

  it('R15 refuses an inactive or never activated one chosen anew, naming which and its code', () => {
    expect(findCatalogConflict([voucherType, { ...expenseItem, isActive: false }])).toEqual({
      code: EApiErrorCode.SampleEntryCatalogNotActive,
      mentions: ['expenseItem', 'VP-CU'],
    });
  });

  it('E15 keeps one the entry already has', () => {
    expect(findCatalogConflict([{ ...voucherType, isActive: false, isKept: true }])).toBeNull();
  });
});

describe('findCodeLockConflict (issue #59, QT-93 h)', () => {
  const entry = { code: 'NV061', isSeeded: false, isUsed: false };

  it('E31 lets an added entry nothing uses take a new code', () => {
    expect(findCodeLockConflict(entry, 'NV063')).toBeNull();
  });

  it('H24 lets a seeded or used entry save with its own code', () => {
    expect(findCodeLockConflict({ ...entry, isSeeded: true }, 'NV061')).toBeNull();
    expect(findCodeLockConflict({ ...entry, isUsed: true }, 'NV061')).toBeNull();
  });

  it('R48 refuses a new code for a seeded or a used entry', () => {
    expect(findCodeLockConflict({ ...entry, isSeeded: true }, 'NV061A')?.code).toBe(
      EApiErrorCode.SampleEntryCodeLocked,
    );
    expect(findCodeLockConflict({ ...entry, isUsed: true }, 'nv061')?.code).toBe(
      EApiErrorCode.SampleEntryCodeLocked,
    );
  });
});

describe('findDeleteConflict (Xóa 2a, 2b)', () => {
  it('H09 deletes an added entry nothing uses', () => {
    expect(findDeleteConflict({ isSeeded: false, isUsed: false })).toBeNull();
  });

  it('R19 refuses a seeded entry with 2a, used or not', () => {
    expect(findDeleteConflict({ isSeeded: true, isUsed: true })?.code).toBe(
      EApiErrorCode.SampleEntrySeeded,
    );
  });

  it('R20, R21 refuse a used added entry with 2b', () => {
    expect(findDeleteConflict({ isSeeded: false, isUsed: true })?.code).toBe(
      EApiErrorCode.SampleEntryInUse,
    );
  });
});

describe('findStatusConflict (QT-93 e)', () => {
  it('H06 lets an active entry stop', () => {
    expect(findStatusConflict('NV060', Active, Active)).toBeNull();
  });

  it('E10, R28 refuse a second command, naming the status it has', () => {
    expect(findStatusConflict('NV060', Inactive, Active)).toEqual({
      code: EApiErrorCode.SampleEntryStatusChanged,
      mentions: ['NV060', Inactive],
    });
  });
});

describe('composeNextSampleEntryCode (4.11 bước 2)', () => {
  it('H20 follows the largest NVxxx code', () => {
    expect(composeNextSampleEntryCode(['NV001', 'NV105', 'NV104'])).toBe('NV106');
    expect(composeNextSampleEntryCode(['NV103', 'nv104'])).toBe('NV105');
  });

  it('H19, E47 starts after the range of the entries Finny loads', () => {
    expect(composeNextSampleEntryCode(['NV001', 'NV056'])).toBe('NV104');
    expect(composeNextSampleEntryCode(['NV056', 'NV060'])).toBe('NV104');
  });

  it('E02 goes past three digits and skips codes of another shape', () => {
    expect(composeNextSampleEntryCode(['NV999', 'TEST-1', 'NVX'])).toBe('NV1000');
  });

  it('starts at NV104 on an empty catalogue', () => {
    expect(composeNextSampleEntryCode([])).toBe('NV104');
  });
});

describe('matchesSampleEntryQuery (4.11 bước 1)', () => {
  const entry = (overrides: Partial<ISampleEntryMatchFacts> = {}): ISampleEntryMatchFacts => ({
    code: 'NV002',
    name: 'Trích BHXH, BHYT, BHTN phần công ty chịu',
    keywords: 'trích bhxh, tính lương',
    voucherTypeId: 'vt-pkt',
    expenseItemId: null,
    isSeeded: true,
    status: Active,
    accountCodes: ['6421', '3383'],
    ...overrides,
  });

  it('H01 shows only active entries by default', () => {
    expect(matchesSampleEntryQuery(entry(), {})).toBe(true);
    expect(matchesSampleEntryQuery(entry({ status: Inactive }), {})).toBe(false);
    expect(
      matchesSampleEntryQuery(entry({ status: Inactive }), { status: ECatalogStatusFilter.All }),
    ).toBe(true);
  });

  it('H10 filters by voucher type, expense item and origin', () => {
    expect(matchesSampleEntryQuery(entry(), { voucherTypeId: 'vt-pc' })).toBe(false);
    expect(matchesSampleEntryQuery(entry(), { expenseItemId: 'ei-1' })).toBe(false);
    expect(matchesSampleEntryQuery(entry(), { origin: ESampleEntryOrigin.Custom })).toBe(false);
    expect(matchesSampleEntryQuery(entry(), { origin: ESampleEntryOrigin.Seeded })).toBe(true);
  });

  it('H11 finds by code, name without marks, keyword and a debit or credit account', () => {
    expect(matchesSampleEntryQuery(entry(), { search: 'nv002' })).toBe(true);
    expect(matchesSampleEntryQuery(entry(), { search: 'phan cong ty' })).toBe(true);
    expect(matchesSampleEntryQuery(entry(), { search: 'tinh luong' })).toBe(true);
    expect(matchesSampleEntryQuery(entry(), { search: '3383' })).toBe(true);
    expect(matchesSampleEntryQuery(entry(), { search: '6421' })).toBe(true);
    expect(matchesSampleEntryQuery(entry(), { search: '1121' })).toBe(false);
  });
});
