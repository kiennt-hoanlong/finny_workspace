import {
  contractAttachmentFixture,
  misaEntryDetailFixture,
  orphanMisaEntryDetailFixture,
  outdatedMisaEntryDetailFixture,
} from '@/test-utils';

import { compareEntryFields, compareEntryLines } from './compare';

import type { IJournalEntryLine } from '@finny/shared';

const { entry } = misaEntryDetailFixture;
const [rent, bank] = entry.lines as [IJournalEntryLine, IJournalEntryLine];
const partner = { id: 'p-150', code: 'DT00150', name: 'Công ty Sông Hồng' };
const otherPartner = { id: 'p-151', code: 'DT00151', name: 'Công ty Minh An' };
const project = { id: 'pj-ocean', code: 'DA001', name: 'Ocean Park' };

/** The lines as an edit of the MISA version saves them: every id is new. */
const savedAgain = (lines: readonly IJournalEntryLine[]): IJournalEntryLine[] =>
  lines.map((line, index) => ({ ...line, id: `ml-${index + 1}`, lineNo: index + 1 }));

const compare = (original: readonly IJournalEntryLine[], misa: readonly IJournalEntryLine[]) => {
  const { markedIds, details } = compareEntryLines(original, misa);
  return { marked: [...markedIds].sort(), details };
};

describe('compareEntryLines (UC 4.20 bước 2)', () => {
  it('marks nothing when the lines say the same, though an edit gave them new ids', () => {
    expect(compare([rent, bank], savedAgain([rent, bank]))).toEqual({ marked: [], details: [] });
  });

  it('marks a line of each version when an amount differs, and shows no column more', () => {
    const misa = savedAgain([{ ...rent, debit: 29_000_000 }, bank]);

    expect(compare([rent, bank], misa)).toEqual({ marked: ['jl-1', 'ml-1'], details: [] });
  });

  it('marks the line added alone, wherever it stands', () => {
    const added = { ...rent, account: { id: 'acc-6422', code: '6422', name: 'Vật liệu' } };

    expect(compare([rent, bank], savedAgain([added, rent, bank])).marked).toEqual(['ml-1']);
    expect(compare([added, rent, bank], savedAgain([rent, bank])).marked).toEqual(['jl-1']);
  });

  it('counts two lines that say the same as two', () => {
    expect(compare([rent, bank], savedAgain([rent, rent, bank])).marked).toEqual(['ml-2']);
  });

  it('shows the details the versions differ in, in the order of the columns', () => {
    const misa = savedAgain([
      { ...rent, partner, project, description: 'Thuê văn phòng', expenseItem: null },
      bank,
    ]);

    expect(compare([rent, bank], misa)).toEqual({
      marked: ['jl-1', 'ml-1'],
      details: ['partner', 'expenseItem', 'project', 'description'],
    });
  });

  it('leaves out a detail the marked lines have in common', () => {
    const { original, entry: misa } = outdatedMisaEntryDetailFixture;

    // The rent is on two accounts in the MISA version, both of the same department.
    expect(compareEntryLines(original?.lines ?? [], misa.lines).details).toEqual([
      'department',
      'expenseItem',
    ]);
    expect(compare([{ ...rent, partner }], savedAgain([{ ...rent, partner, debit: 1 }]))).toEqual({
      marked: ['jl-1', 'ml-1'],
      details: [],
    });
  });

  it('shows the detail two lines exchanged, though the versions name the same ones', () => {
    const [first, second] = [
      { ...rent, id: 'jl-1', partner, debit: 10_000_000 },
      { ...rent, id: 'jl-2', partner: otherPartner, debit: 20_000_000 },
    ];
    const swapped = [
      { ...first, partner: otherPartner },
      { ...second, partner },
    ];

    expect(compare([first, second, bank], savedAgain([...swapped, bank]))).toEqual({
      marked: ['jl-1', 'jl-2', 'ml-1', 'ml-2'],
      details: ['partner'],
    });
    // Whatever order they stand in, and with other amounts too.
    expect(compare([first, second], savedAgain(swapped.toReversed())).details).toEqual(['partner']);
    const others = swapped.map((line) => ({ ...line, debit: line.debit + 1 }));
    expect(compare([first, second], savedAgain(others)).details).toEqual(['partner']);
  });

  it('shows the employee where the pay of an entry is one line, whatever differs', () => {
    const pay = { ...rent, payrollMasked: true, employee: null };

    expect(compare([pay, bank], savedAgain([{ ...pay, debit: 1 }, bank])).details).toEqual([
      'employee',
    ]);
  });

  it('tells a rate and a foreign amount apart, on a line with the same amount in dong', () => {
    const paid = { ...bank, foreignAmount: '1000.00', lineExchangeRate: '25480.000000' };
    const misa = savedAgain([rent, { ...paid, lineExchangeRate: '25481.500000' }]);

    expect(compare([rent, paid], misa)).toEqual({
      marked: ['jl-2', 'ml-2'],
      details: ['lineExchangeRate'],
    });
  });

  it('marks every line of the copy when the original is cancelled: nothing stands against it', () => {
    const { entry: misa } = orphanMisaEntryDetailFixture;

    expect(compare([], misa.lines).marked).toEqual(['ml-1', 'ml-2', 'ml-3']);
  });
});

describe('compareEntryFields', () => {
  it('finds nothing in two versions that differ in their lines alone', () => {
    expect(compareEntryFields(entry, { ...entry, lines: [] })).toEqual([]);
  });

  it('names each field an edit changed, in the order of the card', () => {
    const edited = {
      ...entry,
      postingDate: '2027-01-31',
      documentDate: null,
      documentType: { id: 'dt-pc', code: 'PC', name: 'Phiếu chi' },
      documentNumber: 'PC-01',
      description: 'Tiền thuê văn phòng',
      currencyCode: 'USD',
      attachments: [contractAttachmentFixture],
    };

    expect(compareEntryFields(entry, edited)).toEqual([
      'postingDate',
      'documentDate',
      'documentType',
      'documentNumber',
      'description',
      'currency',
      'attachments',
    ]);
  });

  it('takes the files of a version in any order', () => {
    const attachments = ['sf-1', 'sf-2'].map((storedFileId) => ({
      ...contractAttachmentFixture,
      storedFileId,
    }));

    expect(
      compareEntryFields(
        { ...entry, attachments },
        { ...entry, attachments: attachments.toReversed() },
      ),
    ).toEqual([]);
  });
});
