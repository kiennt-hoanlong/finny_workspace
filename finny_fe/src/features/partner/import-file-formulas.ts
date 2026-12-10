import { parsePartnerImportCellAddress } from './import-cell-address';

import type { IPartnerImportCellAddress } from './import-cell-address';

/**
 * The cells of a workbook that the reader gives as empty while Excel shows something: a cell that
 * shows an error (`#N/A` of a VLOOKUP that found nothing, kept even when pasted as a value), or a
 * formula saved without its value by a program other than Excel. A row sent without such a cell
 * would lose its code, its name or a flag, so the file is refused and the cell named.
 *
 * The reader has no option for these cells, hence this look at the XML of the first sheet.
 */

const WORKBOOK = 'xl/workbook.xml';
const WORKBOOK_RELATIONSHIPS = 'xl/_rels/workbook.xml.rels';
const SHEETS_FOLDER = 'xl/worksheets/';

// Elements may carry a namespace prefix (`<x:c>`), as some writers other than Excel give them.
const FIRST_SHEET_ID = /<(?:\w+:)?sheet\b[^>]*?\s(?:\w+:)?id="([^"]+)"/;
// A cell of type `e`, with what it holds: `<c r="B2" t="e"><f>…</f><v>#N/A</v></c>`.
const ERROR_CELL = /<(?:\w+:)?c\b[^>]*?\st="e"[^>]*?(?:\/>|>[\s\S]*?<\/(?:\w+:)?c>)/g;
const ERROR_VALUE = /<(?:\w+:)?v>([^<]+)<\/(?:\w+:)?v>/;
// An opening `<c>` (not `<c/>`) whose formula has no value after it, or an empty one.
const FORMULA_CELL_WITHOUT_VALUE =
  /<(?:\w+:)?c\b([^>]*)(?<!\/)>\s*<(?:\w+:)?f\b[^>]*(?:\/>|>[^<]*<\/(?:\w+:)?f>)\s*(<(?:\w+:)?v\s*\/>|<(?:\w+:)?v>\s*<\/(?:\w+:)?v>)?\s*<\/(?:\w+:)?c>/g;
// A formula giving text may give an empty one, as `=IF(A2="","",A2)` does; a number never is.
const TEXT_RESULT = /\st="str"/;
const CELL_REFERENCE = /\sr="([A-Z]+\d+)"/;

/** Whether the import reads the cell: a column of the template, under the header. */
export type TPartnerImportCellFilter = (address: IPartnerImportCellAddress) => boolean;

/** A cell the import reads that Excel shows otherwise than the reader gives it. */
export type TPartnerImportFormulaProblem =
  /** A cell that shows an error, as `#N/A`. */
  | { problem: 'errorCell'; cell: string; error: string }
  /** A formula saved without its value. */
  | { problem: 'formulaCell'; cell: string };

interface IFoundCell {
  /** Where the cell starts in the XML: the sheet lists its cells row by row. */
  position: number;
  found: TPartnerImportFormulaProblem;
}

const findRelationshipTarget = (relationships: string, id: string): string | undefined =>
  relationships
    .match(/<(?:\w+:)?Relationship\b[^>]*>/g)
    ?.find((element) => element.includes(`Id="${id}"`))
    ?.match(/\sTarget="([^"]+)"/)?.[1];

/** `worksheets/sheet1.xml` or `/xl/worksheets/sheet1.xml`, as a path in the archive. */
const toArchivePath = (target: string): string =>
  target.startsWith('/') ? target.slice(1) : `xl/${target}`;

/** The XML of the first sheet, as the reader picks it: the first one the workbook lists. */
const readFirstSheetXml = async (bytes: ArrayBuffer): Promise<string | null> => {
  const { strFromU8, unzipSync } = await import('fflate');
  const files = unzipSync(new Uint8Array(bytes), {
    filter: ({ name }) =>
      name === WORKBOOK || name === WORKBOOK_RELATIONSHIPS || name.startsWith(SHEETS_FOLDER),
  });
  const workbook = files[WORKBOOK];
  const relationships = files[WORKBOOK_RELATIONSHIPS];
  if (!workbook || !relationships) return null;
  const id = FIRST_SHEET_ID.exec(strFromU8(workbook))?.[1];
  const target = id ? findRelationshipTarget(strFromU8(relationships), id) : undefined;
  const sheet = target ? files[toArchivePath(target)] : undefined;
  return sheet ? strFromU8(sheet) : null;
};

const findErrorCells = (xml: string): IFoundCell[] =>
  [...xml.matchAll(ERROR_CELL)].flatMap(({ 0: element, index }) => {
    const cell = CELL_REFERENCE.exec(element)?.[1];
    if (!cell) return [];
    const error = ERROR_VALUE.exec(element)?.[1]?.trim();
    // A cell typed as an error without one shows nothing the user could look for.
    const found: TPartnerImportFormulaProblem = error
      ? { problem: 'errorCell', cell, error }
      : { problem: 'formulaCell', cell };
    return [{ position: index, found }];
  });

const findFormulasWithoutValue = (xml: string): IFoundCell[] =>
  [...xml.matchAll(FORMULA_CELL_WITHOUT_VALUE)].flatMap(
    ({ 0: element, 1: attributes = '', 2: emptyValue, index }) => {
      const cell = CELL_REFERENCE.exec(element)?.[1];
      if (!cell || (emptyValue && TEXT_RESULT.test(attributes))) return [];
      return [{ position: index, found: { problem: 'formulaCell', cell } }];
    },
  );

/**
 * The first cell of the first sheet, in the order of the sheet, that the import reads and that
 * shows an error or holds a formula without its value, as Excel names the cell (`C5`), or `null`.
 * A file the reader took is a workbook; anything this look cannot make sense of is left to the
 * API, which judges each row.
 */
export const findPartnerImportFormulaProblem = async (
  bytes: ArrayBuffer,
  isRead: TPartnerImportCellFilter,
): Promise<TPartnerImportFormulaProblem | null> => {
  const xml = await readFirstSheetXml(bytes).catch(() => null);
  if (!xml) return null;
  return (
    [...findErrorCells(xml), ...findFormulasWithoutValue(xml)]
      .filter(({ found }) => {
        const address = parsePartnerImportCellAddress(found.cell);
        return address !== null && isRead(address);
      })
      .sort((first, second) => first.position - second.position)
      .at(0)?.found ?? null
  );
};
