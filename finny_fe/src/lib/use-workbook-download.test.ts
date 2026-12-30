import { act, renderHook } from '@testing-library/react';

import { useWorkbookDownload } from './use-workbook-download';

import type { Sheet } from 'write-excel-file/browser';

import type { IWorkbookFile } from './use-workbook-download';

const writer = vi.hoisted(() => {
  const toFile = vi.fn<(fileName: string) => Promise<void>>(() => Promise.resolve());
  const writeXlsxFile = vi.fn<(sheets: Sheet<Blob>[]) => { toFile: typeof toFile }>(() => ({
    toFile,
  }));
  return { toFile, writeXlsxFile };
});

vi.mock('write-excel-file/browser', () => ({ default: writer.writeXlsxFile }));

const file: IWorkbookFile = { sheets: [{ sheet: 'Dòng lỗi', data: [] }], fileName: 'loi.xlsx' };

describe('useWorkbookDownload', () => {
  afterEach(() => vi.clearAllMocks());

  it('saves what is built under its name, one file at a time', async () => {
    const { result } = renderHook(useWorkbookDownload);
    let finish: (built: IWorkbookFile) => void = () => undefined;
    const build = vi.fn(
      async () =>
        new Promise<IWorkbookFile>((resolve) => {
          finish = resolve;
        }),
    );

    let saving = Promise.resolve();
    // Twice in one press: the second lands before the button is disabled.
    act(() => {
      saving = result.current.save(build);
      void result.current.save(build);
    });
    expect(result.current.isSaving).toBe(true);
    await act(async () => {
      finish(file);
      await saving;
    });

    expect(build).toHaveBeenCalledTimes(1);
    expect(writer.writeXlsxFile).toHaveBeenCalledWith(file.sheets);
    expect(writer.toFile.mock.calls).toEqual([['loi.xlsx']]);
    expect(result.current).toMatchObject({ isSaving: false, failure: null });
  });

  it('tells rows that could not be read from a file that could not be written', async () => {
    const { result } = renderHook(useWorkbookDownload);
    const error = new Error('No rows');

    await act(async () => result.current.save(async () => Promise.reject(error)));
    expect(result.current).toMatchObject({ isSaving: false, failure: { step: 'read', error } });
    expect(writer.toFile).not.toHaveBeenCalled();

    writer.toFile.mockRejectedValueOnce(new Error('Disk full'));
    await act(async () => result.current.save(async () => Promise.resolve(file)));
    expect(result.current).toMatchObject({ isSaving: false, failure: { step: 'write' } });

    await act(async () => result.current.save(async () => Promise.resolve(file)));
    expect(result.current.failure).toBeNull();
  });
});
