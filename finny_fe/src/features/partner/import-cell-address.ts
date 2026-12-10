const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const ADDRESS = /^([A-Z]+)(\d+)$/;

/** A cell of a sheet: `column` counts from 0 (A), `row` from 1, as Excel shows them. */
export interface IPartnerImportCellAddress {
  column: number;
  row: number;
}

const toLetters = (column: number): string => {
  const letter = LETTERS.charAt(column % LETTERS.length);
  return column < LETTERS.length
    ? letter
    : `${toLetters(Math.floor(column / LETTERS.length) - 1)}${letter}`;
};

/** `C5`, as Excel names the cell, for a sentence that sends the user to it. */
export const formatPartnerImportCellAddress = ({ column, row }: IPartnerImportCellAddress) =>
  `${toLetters(column)}${row}`;

/** The cell `C5` names, or `null` for anything else. */
export const parsePartnerImportCellAddress = (text: string): IPartnerImportCellAddress | null => {
  const [, letters, row] = ADDRESS.exec(text) ?? [];
  if (!letters || !row) return null;
  const column = letters
    .split('')
    .reduce((index, letter) => index * LETTERS.length + LETTERS.indexOf(letter) + 1, 0);
  return { column: column - 1, row: Number(row) };
};
