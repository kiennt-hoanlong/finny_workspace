import { EBooksVersion, EMisaEntryLabel, EMisaEntryState, IMisaEntryStanding } from '@finny/shared';

/** The words of the MISA version in the files of the books: those of its screens (UC 4.18). */
export const BOOKS_VERSION_WORDS: Readonly<Record<EBooksVersion, string>> = {
  [EBooksVersion.Original]: 'Version gốc',
  [EBooksVersion.Misa]: 'Version MISA',
};

const STATE_WORDS: Readonly<Record<EMisaEntryState, string>> = {
  [EMisaEntryState.Open]: 'Chưa chốt',
  [EMisaEntryState.Closed]: 'Đã chốt',
};

const LABEL_WORDS: Readonly<Record<EMisaEntryLabel, string>> = {
  [EMisaEntryLabel.Edited]: 'Đã sửa khác version gốc',
  [EMisaEntryLabel.LeftOpen]: 'Để lại, chưa chốt',
  [EMisaEntryLabel.OriginalChanged]: 'Version gốc đã đổi, kiểm lại',
  [EMisaEntryLabel.NeedsReexport]: 'Cần xuất lại',
};

/** The headers of the two columns a book has more in the MISA version (UC 4.7 bước 14). */
export const STANDING_HEADERS = ['Trạng thái', 'Nhãn'] as const;

/** What the two columns say of an entry; its labels may be several at once. */
export const composeStandingWords = ({
  state,
  labels,
}: IMisaEntryStanding): readonly [string, string] => [
  STATE_WORDS[state],
  labels.map((label) => LABEL_WORDS[label]).join('; '),
];
