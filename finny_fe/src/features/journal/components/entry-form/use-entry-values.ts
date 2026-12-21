import { useWatch } from 'react-hook-form';

import type { Control } from 'react-hook-form';

import type { TEntryFormValues } from '../../form-schemas';

/**
 * Everything the form holds, read again on each change: the totals, the preview and the sentences
 * of a refused save are all worked out of it.
 */
export const useEntryValues = (control: Control<TEntryFormValues>): TEntryFormValues => {
  const [
    postingDate,
    documentDate,
    documentTypeId,
    documentNumberSource,
    documentNumber,
    description,
    currencyCode,
    exchangeRate,
    template,
    inputMode,
    lines,
    pairs,
    chosenCashFlowLineIds,
  ] = useWatch({
    control,
    name: [
      'postingDate',
      'documentDate',
      'documentTypeId',
      'documentNumberSource',
      'documentNumber',
      'description',
      'currencyCode',
      'exchangeRate',
      'template',
      'inputMode',
      'lines',
      'pairs',
      'chosenCashFlowLineIds',
    ],
  });
  return {
    postingDate,
    documentDate,
    documentTypeId,
    documentNumberSource,
    documentNumber,
    description,
    currencyCode,
    exchangeRate,
    template,
    inputMode,
    lines,
    pairs,
    chosenCashFlowLineIds,
  };
};
