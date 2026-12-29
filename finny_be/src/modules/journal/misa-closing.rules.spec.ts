import { EJournalEntryStatus } from '@finny/shared';
import { IMisaClosable, isChangedUnlisted, isClosingRepeated } from './misa-closing.rules';

const KHOA = 'user-khoa';
const HOA = 'user-hoa';
const CLOSED_AT = new Date('2027-02-03T02:00:00.000Z');

/** An entry sent as it was read, before anything was done with it. */
const entryOf = (over: Partial<IMisaClosable> = {}): IMisaClosable => ({
  row: {
    id: 'entry-1',
    companyId: 'company-1',
    status: EJournalEntryStatus.Posted,
    revisionCount: 0,
    needsMisaReexport: false,
    updatedAt: CLOSED_AT,
    misaVersion: null,
  },
  entryNumber: 'BT-2027-00001',
  read: { version: 0, originalChanges: 0 },
  isLeftOpen: false,
  closing: null,
  ...over,
});

const closedBy = (byId: string, over: Partial<IMisaClosable> = {}): IMisaClosable =>
  entryOf({ closing: { byId, at: CLOSED_AT }, ...over });

const leftOpen = (isLeftOpen: boolean, over: Partial<IMisaClosable> = {}): IMisaClosable => {
  const entry = entryOf();
  const misaVersion = {
    version: 0,
    originalChanges: 0,
    isClosed: false,
    isLeftOpen,
    isEdited: false,
  };
  return { ...entry, row: { ...entry.row, misaVersion }, isLeftOpen: true, ...over };
};

describe('isClosingRepeated (FIN-01 mục 6 dòng 7)', () => {
  it('knows the closing the same person made, with the same entries left open', () => {
    expect(isClosingRepeated([closedBy(KHOA), leftOpen(true)], KHOA)).toBe(true);
  });

  it('is a new closing while one entry of the list is still to be done as asked', () => {
    expect(isClosingRepeated([entryOf()], KHOA)).toBe(false);
    expect(isClosingRepeated([closedBy(KHOA), entryOf()], KHOA)).toBe(false);
    expect(isClosingRepeated([closedBy(KHOA), leftOpen(false)], KHOA)).toBe(false);
  });

  it('is not one that someone else made, nor one that chose otherwise', () => {
    expect(isClosingRepeated([closedBy(HOA)], KHOA)).toBe(false);
    expect(isClosingRepeated([closedBy(KHOA, { isLeftOpen: true })], KHOA)).toBe(false);
    expect(isClosingRepeated([closedBy(KHOA), leftOpen(true, { isLeftOpen: false })], KHOA)).toBe(
      false,
    );
  });

  it('is not one of entries that changed since they were read', () => {
    const read = { version: 1, originalChanges: 0 };
    expect(isClosingRepeated([closedBy(KHOA, { read })], KHOA)).toBe(false);
    const entry = closedBy(KHOA);
    const amended = { ...entry, row: { ...entry.row, revisionCount: 1 } };
    expect(isClosingRepeated([amended], KHOA)).toBe(false);
  });
});

describe('isChangedUnlisted (UC 4.19, 4a)', () => {
  const { row } = entryOf();
  const touched = {
    version: 0,
    originalChanges: 0,
    isClosed: false,
    isLeftOpen: false,
    isEdited: false,
  };

  it('is an entry edited in the version, or amended or cancelled in the original books', () => {
    expect(isChangedUnlisted({ ...row, misaVersion: { ...touched, version: 1 } })).toBe(true);
    expect(isChangedUnlisted({ ...row, revisionCount: 1 })).toBe(true);
    expect(isChangedUnlisted({ ...row, status: EJournalEntryStatus.Cancelled })).toBe(true);
  });

  it('is not one that was only posted, or left open, since', () => {
    expect(isChangedUnlisted(row)).toBe(false);
    expect(isChangedUnlisted({ ...row, misaVersion: { ...touched, isLeftOpen: true } })).toBe(
      false,
    );
  });
});
