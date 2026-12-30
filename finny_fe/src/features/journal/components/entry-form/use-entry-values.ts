import { useWatch } from 'react-hook-form';

import type { Control } from 'react-hook-form';

import type { TEntryFormValues } from '../../form-schemas';

/**
 * What the form holds besides its rows, read again on each change: the preview and the sentences of
 * a refused save are worked out of it.
 */
export const useEntryValues = (
  control: Control<TEntryFormValues>,
): Omit<TEntryFormValues, 'lines' | 'pairs'> => {
  const [
    postingDate,
    documentDate,
    documentTypeId,
    savedType,
    isTypeStopped,
    documentNumberSource,
    documentNumber,
    description,
    currencyCode,
    template,
    inputMode,
    chosenCashFlowLineIds,
    isDueDateSetOnPosting,
  ] = useWatch({
    control,
    name: [
      'postingDate',
      'documentDate',
      'documentTypeId',
      'savedType',
      'isTypeStopped',
      'documentNumberSource',
      'documentNumber',
      'description',
      'currencyCode',
      'template',
      'inputMode',
      'chosenCashFlowLineIds',
      'isDueDateSetOnPosting',
    ],
  });
  return {
    postingDate,
    documentDate,
    documentTypeId,
    savedType,
    isTypeStopped,
    documentNumberSource,
    documentNumber,
    description,
    currencyCode,
    template,
    inputMode,
    chosenCashFlowLineIds,
    isDueDateSetOnPosting,
  };
};
