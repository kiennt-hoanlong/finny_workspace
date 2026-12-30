import { EJournalEntryStatus, EMergedRowsState } from '@finny/shared';

import { createI18n } from '@/i18n';

import { composeSharedRowSentences, countKeptIn, nameMergeTarget } from './shared-rows-text';

import type { IEntryImportMergedDocument, IEntryImportMergeTarget } from '@finny/shared';

const t = createI18n('vi').getFixedT('vi', 'entryImport');
const { Draft, Posted, Cancelled } = EJournalEntryStatus;
const { Kept, Removable, TakenOut } = EMergedRowsState;

const target = (over: Partial<IEntryImportMergeTarget> = {}): IEntryImportMergeTarget => ({
  id: 'je-1',
  entryNumber: null,
  documentNumber: 'PC00004',
  status: Draft,
  ...over,
});

const merged = (
  entry: IEntryImportMergeTarget | null,
  rowsState: EMergedRowsState,
): IEntryImportMergedDocument => ({
  documentNumber: 'PC00004',
  rowNos: [5],
  totalAmount: 9_000_000,
  entry,
  rowsState,
});

describe('nameMergeTarget', () => {
  it('goes by the number of the entry, or by the document of a draft', () => {
    expect(nameMergeTarget(t, target({ entryNumber: 'BT-2025-00012', status: Posted }))).toBe(
      'BT-2025-00012',
    );
    expect(nameMergeTarget(t, target())).toBe('Nháp · PC00004');
    expect(nameMergeTarget(t, target({ documentNumber: null }))).toBe('Nháp · Chưa có số');
  });
});

describe('countKeptIn', () => {
  it('counts each entry that keeps rows once, as the server does', () => {
    const posted = target({ id: 'je-2', status: Posted });
    expect(
      countKeptIn({
        merged: [
          merged(posted, Kept),
          merged(posted, Kept),
          merged(target({ id: 'je-3', status: Cancelled }), Kept),
          merged(target(), Removable),
          merged(null, TakenOut),
        ],
      }),
    ).toBe(2);
  });
});

describe('composeSharedRowSentences', () => {
  it('says nothing of an import that shares no row, or whose rows can be taken out', () => {
    const quiet = [
      merged(target(), Removable),
      merged(null, TakenOut),
      // Out of the books already: whatever it keeps counts nowhere.
      merged(target({ status: Cancelled, entryNumber: 'BT-2025-00009' }), Kept),
    ];
    expect(composeSharedRowSentences(t, { takenIn: [], merged: quiet })).toEqual([]);
  });

  it('names the documents of each other file that go too (1426-q6)', () => {
    const takenIn = [
      { documentNumber: 'PC00001', fileName: 'tep-2.xlsx' },
      { documentNumber: 'PC00005', fileName: 'tep-3.xlsx' },
      { documentNumber: 'PC00002', fileName: 'tep-2.xlsx' },
      { documentNumber: null, fileName: 'tep-4.xlsx' },
    ];
    expect(composeSharedRowSentences(t, { takenIn, merged: [] })).toEqual([
      'Chứng từ PC00001, PC00002 của tệp tep-2.xlsx đã gộp vào lần nhập này cũng mất theo',
      'Chứng từ PC00005 của tệp tep-3.xlsx đã gộp vào lần nhập này cũng mất theo',
      'Các dòng của tệp tep-4.xlsx đã gộp vào lần nhập này cũng mất theo',
    ]);
  });

  it('counts the others past the first five', () => {
    const takenIn = Array.from({ length: 7 }, (_, index) => ({
      documentNumber: `PC${index + 1}`,
      fileName: 'tep-2.xlsx',
    }));
    expect(composeSharedRowSentences(t, { takenIn, merged: [] })).toEqual([
      'Chứng từ PC1, PC2, PC3, PC4, PC5 và 2 mục khác của tệp tep-2.xlsx đã gộp vào lần nhập này cũng mất theo',
    ]);
  });

  it('names once each entry the rows of the file stay in (d11 b)', () => {
    const posted = target({ id: 'je-2', entryNumber: 'BT-2025-00012', status: Posted });
    const kept = [merged(posted, Kept), merged(posted, Kept), merged(target(), Kept)];
    expect(composeSharedRowSentences(t, { takenIn: [], merged: kept })).toEqual([
      'Các dòng của tệp đã gộp vào bút toán BT-2025-00012, Nháp · PC00004 vẫn giữ nguyên',
    ]);
  });
});
