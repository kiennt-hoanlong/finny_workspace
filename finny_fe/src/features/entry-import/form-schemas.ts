import { ENTRY_IMPORT_MAX_FILE_BYTES } from '@finny/shared';
import { z } from 'zod';

import { getWrongTypeKey } from './issues';

const XLSX_NAME = /\.xlsx$/i;

/** What a browser offers in the file dialog of "Tệp Excel". */
export const ENTRY_FILE_ACCEPT =
  '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** 2a: what the name and the size of a file tell. What only reading it tells comes from the backend. */
const findFileError = ({ name, size }: File): string | null => {
  if (!XLSX_NAME.test(name)) return `entryImport:${getWrongTypeKey(name)}`;
  return size > ENTRY_IMPORT_MAX_FILE_BYTES ? 'entryImport:file.tooLarge' : null;
};

/** The "Nhập bút toán" dialog (UC 4.17 bước 2). Messages are i18n keys that quote `fileName`. */
export const importEntriesSchema = z.object({
  file: z
    .instanceof(File)
    .nullable()
    .pipe(z.instanceof(File, { error: 'entryImport:dialog.file.required' }))
    .superRefine((file, context) => {
      const message = findFileError(file);
      if (message !== null) context.addIssue({ code: 'custom', message });
    }),
});

/** What the dialog holds: no file until one is chosen. */
export type TImportEntriesValues = z.input<typeof importEntriesSchema>;

/** What "Nhập" sends. */
export type TImportEntriesInput = z.output<typeof importEntriesSchema>;
