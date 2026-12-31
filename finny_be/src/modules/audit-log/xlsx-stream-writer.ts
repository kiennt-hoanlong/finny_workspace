import { once } from 'node:events';
import { PassThrough, Writable } from 'node:stream';
import archiver, { Archiver } from 'archiver';

/**
 * Writes one sheet of an `.xlsx` file row by row into a stream, holding no more than the row in
 * hand: a file of a million lines never sits in memory (FIN-21 UC-04). The library the other
 * exports use builds the whole sheet first, so this file is written as what it is: a zip of a few
 * small XML parts and the sheet, which is the only part that grows.
 */

const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const MAIN_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE_RELS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const OFFICE_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

const CONTENT_TYPES = `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${OFFICE_TYPE}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${OFFICE_TYPE}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${OFFICE_TYPE}.styles+xml"/></Types>`;

const ROOT_RELS = `${XML_HEAD}<Relationships xmlns="${PACKAGE_RELS}"><Relationship Id="rId1" Type="${REL_NS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;

const WORKBOOK_RELS = `${XML_HEAD}<Relationships xmlns="${PACKAGE_RELS}"><Relationship Id="rId1" Type="${REL_NS}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL_NS}/styles" Target="styles.xml"/></Relationships>`;

/** Two cell formats: the plain one, and one that wraps so a cell shows each of its lines. */
const STYLES = `${XML_HEAD}<styleSheet xmlns="${MAIN_NS}"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs></styleSheet>`;

const WRAPPED_STYLE = 1;

const escapeXml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** `A`, `B`, … `Z`, `AA`: the letters of a column, counted from 0. */
const columnName = (index: number): string => {
  const letter = String.fromCharCode(65 + (index % 26));
  return index < 26 ? letter : `${columnName(Math.floor(index / 26) - 1)}${letter}`;
};

const cellXml = (value: string | number, reference: string): string => {
  if (typeof value === 'number') {
    return `<c r="${reference}"><v>${value}</v></c>`;
  }
  if (value === '') {
    return '';
  }
  const style = value.includes('\n') ? ` s="${WRAPPED_STYLE}"` : '';
  return `<c r="${reference}" t="inlineStr"${style}><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
};

export class XlsxStreamWriter {
  private readonly zip: Archiver;
  private readonly sheet = new PassThrough();
  private readonly output: Writable;
  /** Resolves once the last byte has been taken; rejects with whatever stopped the file. */
  private readonly done: Promise<void>;
  private failure: Error | null = null;
  private isFinished = false;
  private rowNumber = 0;

  constructor(output: Writable, sheetName: string) {
    this.output = output;
    this.zip = archiver('zip', { zlib: { level: 6 } });
    this.done = new Promise((resolve, reject) => {
      const fail = (error: Error): void => {
        this.failure ??= error;
        reject(this.failure);
        // Whoever waits for room in the sheet is let go, and then told.
        this.sheet.emit('drain');
      };
      this.zip.on('error', fail);
      this.zip.on('warning', fail);
      output.on('error', fail);
      output.once('finish', () => {
        this.isFinished = true;
        resolve();
      });
      // Closed before its last byte was taken: the store gave the file up without saying why.
      output.once('close', () => {
        if (!this.isFinished) {
          fail(new Error('The file was closed before it was whole'));
        }
      });
    });
    // Nobody may be waiting yet: the failure is told by the next call.
    this.done.catch(() => undefined);
    this.zip.pipe(output);
    this.zip.append(CONTENT_TYPES, { name: '[Content_Types].xml' });
    this.zip.append(ROOT_RELS, { name: '_rels/.rels' });
    this.zip.append(
      `${XML_HEAD}<workbook xmlns="${MAIN_NS}" xmlns:r="${REL_NS}"><sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      { name: 'xl/workbook.xml' },
    );
    this.zip.append(WORKBOOK_RELS, { name: 'xl/_rels/workbook.xml.rels' });
    this.zip.append(STYLES, { name: 'xl/styles.xml' });
    this.zip.append(this.sheet, { name: 'xl/worksheets/sheet1.xml' });
    this.sheet.write(`${XML_HEAD}<worksheet xmlns="${MAIN_NS}"><sheetData>`);
  }

  /** Waits when the store takes the file more slowly than it is written. */
  async writeRow(cells: readonly (string | number)[]): Promise<void> {
    this.assertRunning();
    this.rowNumber += 1;
    const row = this.rowNumber;
    const xml = cells.map((cell, index) => cellXml(cell, `${columnName(index)}${row}`)).join('');
    if (!this.sheet.write(`<row r="${row}">${xml}</row>`)) {
      await once(this.sheet, 'drain');
      this.assertRunning();
    }
  }

  /**
   * Closes the sheet and the file; resolves once the last byte has been taken. A store that fails
   * while the file is closed is told here too: nothing waits for a zip nobody reads any more.
   */
  async finish(): Promise<void> {
    this.assertRunning();
    this.sheet.end('</sheetData></worksheet>');
    void this.zip.finalize().catch(() => undefined);
    await this.done;
  }

  /**
   * Stops writing: what was written so far is no file. Resolves once the store has let go of it,
   * so that removing the file afterwards removes all of it.
   */
  async abort(): Promise<void> {
    this.failure ??= new Error('The file was given up');
    this.zip.abort();
    this.sheet.destroy();
    if (this.output.closed) {
      return;
    }
    const closed = once(this.output, 'close').catch(() => undefined);
    this.output.destroy();
    await closed;
  }

  private assertRunning(): void {
    if (this.failure) {
      throw this.failure;
    }
  }
}
