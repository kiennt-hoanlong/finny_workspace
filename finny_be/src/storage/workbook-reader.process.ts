import { getHeapStatistics } from 'node:v8';

/** The file and its limits, as `workbook-reader.ts` sends them. */
interface IAsk {
  bytes: Uint8Array;
  maxFilledRows: number;
  memoryLimitBytes: number;
}

const MEMORY_CHECK_MS = 25;

/** `--max-old-space-size` counts objects, not the buffers a file inflates into. */
const watchBuffers = (limitBytes: number): void => {
  setInterval(() => {
    if (getHeapStatistics().external_memory > limitBytes) {
      process.kill(process.pid, 'SIGKILL');
    }
  }, MEMORY_CHECK_MS);
};

/** The library throws in many ways on a file that is not a workbook: `null` for all of them. */
const readSheets = async ({ bytes, maxFilledRows }: IAsk) => {
  const { default: readXlsxFile } = await import('read-excel-file/node');
  const sheets = await readXlsxFile(Buffer.from(bytes)).catch(() => null);
  return (
    sheets?.map(({ sheet, data }) => {
      const filledRowCount = data.filter((row) => row.some((cell) => cell !== null)).length;
      return { name: sheet, filledRowCount, rows: filledRowCount > maxFilledRows ? null : data };
    }) ?? null
  );
};

process.once('message', (ask: IAsk) => {
  watchBuffers(ask.memoryLimitBytes);
  void readSheets(ask).then((sheets) => process.send?.(sheets, () => process.exit()));
});
// Nobody is left to answer.
process.once('disconnect', () => process.exit());
