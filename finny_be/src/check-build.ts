import { isDeepStrictEqual } from 'node:util';
import writeXlsxFile from 'write-excel-file/node';
import { readWorkbook } from './storage/workbook-reader';

const DAY = new Date(Date.UTC(2026, 11, 30));

/**
 * Tries what the backend starts by itself out of `dist`: the tests run the sources, and would not
 * see it missing. An Excel file is read by a program of its own. Run after `pnpm build` in CI, and
 * by hand in the image (docs/operations.md, mục 15).
 */
async function main(): Promise<void> {
  const file = await writeXlsxFile([
    {
      sheet: 'Sheet1',
      data: [
        [
          { value: DAY, type: Date, format: 'dd/mm/yyyy' },
          { value: 'Phiếu chi', type: String },
          { value: 20_000_000, type: Number },
        ],
      ],
    },
  ]).toBuffer();
  const reading = await readWorkbook(file, { maxFilledRows: 1 });
  if (!isDeepStrictEqual(reading.sheets?.[0]?.rows, [[DAY, 'Phiếu chi', 20_000_000]])) {
    throw new Error(`This build does not read an Excel file: ${JSON.stringify(reading)}`);
  }
  process.stdout.write('This build reads an Excel file.\n');
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
