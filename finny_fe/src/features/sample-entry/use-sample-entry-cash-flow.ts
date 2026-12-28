import { useQuery } from '@tanstack/react-query';
import { useWatch } from 'react-hook-form';

import { sampleEntryCashFlowOptions } from './queries';
import { composeCashFlowPreviewInput } from './sample-entry-view';

import type { ICashFlowTarget, ISampleEntry } from '@finny/shared';

import type { TSampleEntryForm } from './use-sample-entry-form';

interface ICashFlowPreview {
  targets: ICashFlowTarget[];
  /** Why the last reading failed: said in the field, which then shows no line. */
  error: Error | null;
  retry: () => void;
}

/**
 * Where the lines typed in the form go on B03, asked again each time an account changes. Until the
 * first answer the form shows what the entry had when it was read.
 */
export const useCashFlowTargets = (
  form: TSampleEntryForm,
  entry: ISampleEntry | null,
): ICashFlowPreview => {
  const lines = useWatch({ control: form.control, name: 'lines' });
  const input = composeCashFlowPreviewInput(entry?.id ?? null, lines);
  const { data, error, refetch } = useQuery(sampleEntryCashFlowOptions(input));

  const retry = (): void => {
    void refetch();
  };

  if (input === null || error) return { targets: [], error, retry };
  return { targets: data ?? entry?.cashFlowTargets ?? [], error: null, retry };
};
