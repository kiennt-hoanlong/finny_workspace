import { once } from 'node:events';
import { Writable } from 'node:stream';
import { stream as excelStream, Worksheet } from 'exceljs';

/**
 * Writes one sheet of an `.xlsx` file row by row into a stream (FIN-21 UC-04), with the streaming
 * writer of exceljs (decided by the owner, 31/12/2026). That writer still holds the sheet until it
 * is closed, about 660 MB for a million short lines: accepted, as an export is not expected to come
 * near that many.
 */

type TWorkbookWriter = InstanceType<typeof excelStream.xlsx.WorkbookWriter>;

const WRAPPED = { wrapText: true, vertical: 'top' } as const;

export class XlsxStreamWriter {
  private readonly workbook: TWorkbookWriter;
  private readonly sheet: Worksheet;
  private readonly output: Writable;
  /** Resolves once the last byte has been taken; rejects with whatever stopped the file. */
  private readonly done: Promise<void>;
  private failure: Error | null = null;
  private isFinished = false;

  constructor(output: Writable, sheetName: string) {
    this.output = output;
    this.done = new Promise((resolve, reject) => {
      const fail = (error: Error): void => {
        this.failure ??= error;
        reject(this.failure);
      };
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
    this.workbook = new excelStream.xlsx.WorkbookWriter({
      stream: output,
      useSharedStrings: false,
      useStyles: true,
    });
    this.sheet = this.workbook.addWorksheet(sheetName);
  }

  /** Waits when the store takes the file more slowly than it is written. */
  async writeRow(cells: readonly (string | number)[]): Promise<void> {
    this.assertRunning();
    const row = this.sheet.addRow(cells.map((cell) => (cell === '' ? null : cell)));
    cells.forEach((cell, index) => {
      // A cell of several lines shows each of them.
      if (typeof cell === 'string' && cell.includes('\n')) {
        row.getCell(index + 1).alignment = WRAPPED;
      }
    });
    row.commit();
    if (this.output.writableNeedDrain) {
      await Promise.race([once(this.output, 'drain'), this.done]);
      this.assertRunning();
    }
  }

  /** Closes the sheet and the file; resolves once the last byte has been taken. */
  async finish(): Promise<void> {
    this.assertRunning();
    this.sheet.commit();
    void this.workbook.commit().catch(() => undefined);
    await this.done;
  }

  /**
   * Stops writing: what was written so far is no file. Resolves once the store has let go of it,
   * so that removing the file afterwards removes all of it.
   */
  async abort(): Promise<void> {
    this.failure ??= new Error('The file was given up');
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
