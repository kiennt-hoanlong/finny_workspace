import { useQuery } from '@tanstack/react-query';
import { useWatch } from 'react-hook-form';

import { sampleEntryCashFlowOptions } from './queries';
import { composeCashFlowPreviewInput } from './sample-entry-view';

import type { ICashFlowTarget, ISampleEntry } from '@finny/shared';

import type { TSampleEntryForm } from './use-sample-entry-form';

/**
 * Where the lines typed in the form go on B03, asked again each time an account changes. Until the
 * first answer the form shows what the entry had when it was read.
 */
export const useCashFlowTargets = (
  form: TSampleEntryForm,
  entry: ISampleEntry | null,
): ICashFlowTarget[] => {
  const lines = useWatch({ control: form.control, name: 'lines' });
  const input = composeCashFlowPreviewInput(entry?.id ?? null, lines);
  const { data, isError } = useQuery(sampleEntryCashFlowOptions(input));

  if (input === null || isError) return [];
  return data ?? entry?.cashFlowTargets ?? [];
};
