import { EDocumentNumberSource } from '@finny/shared';
import { useWatch } from 'react-hook-form';

import { readIsoDate } from '@mindra-ui';

import { useNextDocumentNumberQuery } from '../../hooks';

import type { TEntryFormApi } from './use-entry-lines';

/**
 * "Số chứng từ" (UC 4.2 bước 3): the number the system expects for the type and the date of the
 * document, until the user types another one. Emptying the box, or "Dùng số hệ thống", brings the
 * expected number back. A locked number (sửa thẳng, UF-2) is the one the entry has: nothing is
 * expected.
 */
export const useDocumentNumber = ({ control, setValue }: TEntryFormApi, isLocked = false) => {
  const [documentTypeId, documentDateText, source, typed] = useWatch({
    control,
    name: ['documentTypeId', 'documentDate', 'documentNumberSource', 'documentNumber'],
  });
  const documentDate = readIsoDate(documentDateText);
  const { data } = useNextDocumentNumberQuery(
    !isLocked && documentTypeId && documentDate ? { documentTypeId, documentDate } : null,
  );
  const expected = data?.number ?? null;
  const isTyped = source === EDocumentNumberSource.Manual;

  const takeSystemNumber = (): void => {
    setValue('documentNumber', '', { shouldDirty: true });
    setValue('documentNumberSource', EDocumentNumberSource.System, { shouldDirty: true });
  };

  return {
    /** What is sent as the number the form showed. */
    expected,
    /** What the box holds. */
    shown: isTyped || isLocked ? typed : (expected ?? ''),
    /** The box shows the expected number: "Số dự kiến, sửa được". */
    isExpectedShown: !isTyped && !isLocked && expected !== null,
    isLocked,
    type: (text: string): void => {
      if (text === '') {
        takeSystemNumber();
        return;
      }
      setValue('documentNumber', text, { shouldDirty: true });
      setValue('documentNumberSource', EDocumentNumberSource.Manual, { shouldDirty: true });
    },
    takeSystemNumber,
  };
};

export type TDocumentNumberApi = ReturnType<typeof useDocumentNumber>;
