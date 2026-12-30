import { useRef, useState } from 'react';

import { saveWorkbook } from './workbook';

import type { TWorkbookFailure, TWorkbookSheet } from './workbook';

export interface IWorkbookFile {
  sheets: TWorkbookSheet[];
  fileName: string;
}

/**
 * An `.xlsx` file the browser builds, out of rows it may have to ask the API for, and saves. One at
 * a time; `failure` stays until the next one is asked for.
 */
export const useWorkbookDownload = () => {
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState<TWorkbookFailure | null>(null);
  // A second click lands before the button is disabled: it must not save a second file.
  const isBusy = useRef(false);

  const save = async (build: () => Promise<IWorkbookFile>): Promise<void> => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsSaving(true);
    setFailure(null);
    try {
      const { sheets, fileName } = await build();
      await saveWorkbook(sheets, fileName).catch(() => {
        setFailure({ step: 'write' });
      });
    } catch (error) {
      setFailure({ step: 'read', error });
    } finally {
      isBusy.current = false;
      setIsSaving(false);
    }
  };

  return { save, isSaving, failure };
};
