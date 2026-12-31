import { EXCEL_CELL_MAX_CHARS } from '@finny/shared';

/**
 * What goes into the cells of the audit log export (FIN-21 UC-04 step 4). Pure functions: the
 * values they take are already masked.
 */

/** What Excel would read as a formula. */
const FORMULA_START = /^[=+\-@]/;

/** The control characters XML 1.0 has no way to write; tab and line break stay. */
const isWritable = (char: string): boolean => {
  const code = char.charCodeAt(0);
  return (code >= 0x20 || code === 0x09 || code === 0x0a || code === 0x0d) && code < 0xfffe;
};

/**
 * A text someone typed, as a cell holds it: one that looks like a formula gets an apostrophe
 * before it so Excel never runs it (as FIN-02 QT-89 p), and characters a workbook cannot hold go.
 */
export const guardCellText = (text: string | null | undefined): string => {
  const written = [...(text ?? '')].filter(isWritable).join('');
  return FORMULA_START.test(written) ? `'${written}` : written;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const showScalar = (value: unknown): string => {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'boolean') {
    return value ? 'Có' : 'Không';
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }
  return JSON.stringify(value);
};

/** A detail line of a record (a line of a journal entry) on one line of the cell. */
const showDetail = (detail: Record<string, unknown>): string =>
  Object.entries(detail)
    .map(([key, value]) => `${key}: ${showScalar(value)}`)
    .join('; ');

const linesOfField = (name: string, value: unknown): string[] => {
  if (Array.isArray(value) && value.length > 0 && value.every(isRecord)) {
    return value.map((detail, index) => `${name} ${index + 1}: ${showDetail(detail)}`);
  }
  if (Array.isArray(value)) {
    return [`${name}: ${value.map(showScalar).join(', ')}`];
  }
  return [`${name}: ${showScalar(value)}`];
};

/**
 * The value before or after of a line as "name: value", one field a line, in the order the line
 * stores them. A list of detail lines gives one line each, so a long record is cut between them.
 */
export const composeValueLines = (
  values: Record<string, unknown> | null,
  nameOf: (key: string) => string,
): string[] =>
  values === null
    ? []
    : Object.entries(values).flatMap(([key, value]) => linesOfField(nameOf(key), value));

const composeLeftNote = (left: number): string => `… còn ${left} dòng, xem trên Finny`;

/**
 * The lines of a cell, cut after the last one that fits when they are more than a cell holds, with
 * how many are left written under them. The note counts in what the cell holds.
 */
export const fitCell = (lines: readonly string[]): string => {
  const whole = lines.join('\n');
  if (whole.length <= EXCEL_CELL_MAX_CHARS) {
    return whole;
  }
  let kept = 0;
  let length = 0;
  for (const line of lines) {
    const next = length + line.length + 1;
    if (next + composeLeftNote(lines.length - kept - 1).length > EXCEL_CELL_MAX_CHARS) {
      break;
    }
    length = next;
    kept += 1;
  }
  return [...lines.slice(0, kept), composeLeftNote(lines.length - kept)].join('\n');
};
